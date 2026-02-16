import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dbPath = path.join(__dirname, 'db.json')

const PORT = Number(process.env.PORT || 4000)
const JWT_SECRET = process.env.JWT_SECRET
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173'
const MONGODB_URI = process.env.MONGODB_URI
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'studyng'
const NEWSDATA_API_KEY = process.env.NEWSDATA_API_KEY || ''
const GNEWS_API_KEY = process.env.GNEWS_API_KEY || ''
const ALOC_API_BASE_URL = process.env.ALOC_API_BASE_URL || 'https://questions.aloc.com.ng/api/v2'
const ALOC_ACCESS_TOKEN = process.env.ALOC_ACCESS_TOKEN || ''
const REQUEST_TIMEOUT_MS = 8000
const ALOC_REQUEST_TIMEOUT_MS = 3500
let alocCooldownUntil = 0

if (!JWT_SECRET) {
  throw new Error('Missing required env: JWT_SECRET')
}
if (!MONGODB_URI) {
  throw new Error('Missing required env: MONGODB_URI')
}

const app = express()
app.set('trust proxy', 1)
app.use(helmet())
app.use(express.json({ limit: '1mb' }))

const allowedOrigins = CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
function isLocalDevOrigin(origin = '') {
  try {
    const parsed = new URL(origin)
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true)
    if (isLocalDevOrigin(origin)) return callback(null, true)
    if (allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('CORS blocked for this origin'))
  },
}))

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
}))

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true })

const newsSchema = new mongoose.Schema({
  tag: { type: String, required: true, trim: true },
  category: { type: String, enum: ['All', 'Admissions', 'JAMB'], default: 'All' },
  title: { type: String, required: true, trim: true },
  desc: { type: String, required: true, trim: true },
  meta: { type: String, default: '' },
  url: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  content: { type: String, default: '' },
}, { timestamps: true })

const institutionSchema = new mongoose.Schema({
  initials: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  type: { type: String, enum: ['Federal', 'State', 'Private'], required: true },
  cutoff: { type: String, default: 'N/A' },
  courses: { type: String, default: 'N/A' },
}, { timestamps: true })

const newsletterSubscriberSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
}, { timestamps: true })

const quizAttemptSchema = new mongoose.Schema({
  quizId: { type: String, required: true, trim: true },
  answerIndex: { type: Number, required: true },
  isCorrect: { type: Boolean, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
}, { timestamps: true })

const cbtAttemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
  subject: { type: String, required: true, trim: true },
  totalQuestions: { type: Number, required: true },
  correctAnswers: { type: Number, required: true },
  scorePercent: { type: Number, required: true },
  durationSec: { type: Number, required: true },
  answers: [{
    questionId: { type: String, required: true, trim: true },
    selectedIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
  }],
}, { timestamps: true })

const User = mongoose.model('User', userSchema)
const News = mongoose.model('News', newsSchema)
const Institution = mongoose.model('Institution', institutionSchema)
const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', newsletterSubscriberSchema)
const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema)
const CbtAttempt = mongoose.model('CbtAttempt', cbtAttemptSchema)

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    createdAt: user.createdAt,
  }
}

function mapNews(item) {
  return {
    id: item._id.toString(),
    tag: item.tag,
    category: item.category,
    title: item.title,
    desc: item.desc,
    meta: item.meta,
    url: item.url || '',
    imageUrl: item.imageUrl || '',
    content: item.content || item.desc,
  }
}

function mapInstitution(item) {
  return {
    id: item._id.toString(),
    initials: item.initials,
    name: item.name,
    location: item.location,
    type: item.type,
    cutoff: item.cutoff,
    courses: item.courses,
  }
}

function initialsForName(name = '') {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
  return letters || 'NA'
}

function inferInstitutionType(name = '') {
  if (/federal/i.test(name)) return 'Federal'
  if (/state/i.test(name)) return 'State'
  if (/private/i.test(name)) return 'Private'
  return 'Private'
}

function normalizeNewsTag(title = '') {
  if (/jamb|utme|caps/i.test(title)) return 'JAMB Update'
  if (/admission|post[-\s]?utme|screening/i.test(title)) return 'Admission News'
  return 'Education News'
}

function newsQueryForCategory(category) {
  if (category === 'JAMB') {
    return '(JAMB OR UTME OR CAPS OR WAEC OR NECO) AND (education OR school OR university) AND (Nigeria OR Nigerian)'
  }
  if (category === 'Admissions') {
    return '(admission OR "post-UTME" OR screening OR matriculation) AND (university OR polytechnic OR college OR school) AND (Nigeria OR Nigerian)'
  }
  return '(education OR school OR university OR polytechnic OR college OR JAMB OR WAEC OR NECO OR admission) AND (Nigeria OR Nigerian)'
}

function formatNewsMeta(publishedAt, sourceName) {
  const dt = new Date(publishedAt)
  const dateLabel = Number.isNaN(dt.getTime()) ? 'Recent' : dt.toISOString().slice(0, 10)
  return `${dateLabel} | ${sourceName || 'Unknown source'}`
}

function isEducationArticle(article) {
  const title = (article?.title || '').toLowerCase()
  const desc = (article?.description || '').toLowerCase()
  const text = `${title} ${desc}`
  const educationPattern = /(education|school|university|polytechnic|college|admission|jamb|utme|waec|neco|post[-\s]?utme|student|scholarship)/
  return educationPattern.test(text)
}

function getLegacyNewsItems({ category, q }) {
  let legacy = []
  try {
    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'))
      legacy = Array.isArray(parsed.news) ? parsed.news : []
    }
  } catch {
    legacy = []
  }

  const queryText = q.toLowerCase()
  return legacy
    .filter((item) => {
      const categoryOk = category === 'All' || item.category === category
      const text = `${item.title} ${item.desc} ${item.tag}`.toLowerCase()
      const queryOk = !queryText || text.includes(queryText)
      return categoryOk && queryOk
    })
    .map((item, index) => ({
      id: item.id || `legacy-${index}`,
      tag: item.tag || 'Education News',
      category: item.category || 'All',
      title: item.title || 'Untitled',
      desc: item.desc || 'No description available.',
      meta: item.meta || 'Community',
      url: item.url || '',
      imageUrl: item.imageUrl || item.image_url || '',
      content: item.content || item.desc || '',
    }))
}

function mergeUniqueNews(...lists) {
  const seen = new Set()
  const merged = []
  for (const list of lists) {
    for (const item of list || []) {
      const key = `${(item.title || '').toLowerCase()}|${(item.url || '').toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
  }
  return merged
}

function filterForNews(category, q) {
  const filter = {}
  if (category !== 'All') filter.category = category
  if (q) {
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = [{ title: regex }, { desc: regex }, { tag: regex }]
  }
  return filter
}

const JAMB_SUBJECT_COMBINATIONS = {
  Medicine: ['English', 'Biology', 'Chemistry', 'Physics'],
  Pharmacy: ['English', 'Biology', 'Chemistry', 'Physics'],
  Law: ['English', 'Literature', 'Government', 'CRS'],
  Engineering: ['English', 'Mathematics', 'Physics', 'Chemistry'],
  'Computer Science': ['English', 'Mathematics', 'Physics', 'Chemistry'],
  Accounting: ['English', 'Mathematics', 'Economics', 'Commerce'],
  Economics: ['English', 'Mathematics', 'Economics', 'Government'],
  'Mass Communication': ['English', 'Literature', 'Government', 'CRS'],
}

const JAMB_SYLLABUS = {
  English: [
    'Lexis and structure',
    'Comprehension passages',
    'Oral forms',
    'Summary writing',
    'Figures of speech',
  ],
  Mathematics: [
    'Number base and fractions',
    'Algebraic processes',
    'Coordinate geometry',
    'Trigonometry',
    'Statistics and probability',
  ],
  Physics: [
    'Measurements and units',
    'Motion and forces',
    'Electric field and circuits',
    'Waves and optics',
    'Modern physics',
  ],
  Chemistry: [
    'Atomic structure',
    'Periodic table and bonding',
    'Stoichiometry',
    'Acids, bases and salts',
    'Organic chemistry basics',
  ],
  Biology: [
    'Cell biology',
    'Genetics and evolution',
    'Ecology',
    'Plant and animal nutrition',
    'Human physiology',
  ],
}

const JAMB_QUESTION_BANK = [
  {
    id: 'eng-001',
    subject: 'English',
    question: 'Choose the option nearest in meaning to "meticulous".',
    options: ['Careless', 'Careful', 'Hasty', 'Unclear'],
    correctIndex: 1,
    explanation: 'Meticulous means very careful and precise.',
  },
  {
    id: 'eng-002',
    subject: 'English',
    question: 'Identify the correctly punctuated sentence.',
    options: ['Lets eat, grandma.', 'Let’s eat grandma.', 'Let’s eat, grandma.', 'Lets eat grandma'],
    correctIndex: 2,
    explanation: 'Comma placement changes the meaning; option C is correct.',
  },
  {
    id: 'eng-003',
    subject: 'English',
    question: 'The antonym of "scarce" is:',
    options: ['Rare', 'Limited', 'Plentiful', 'Insufficient'],
    correctIndex: 2,
    explanation: 'Plentiful is the opposite of scarce.',
  },
  {
    id: 'eng-004',
    subject: 'English',
    question: 'A group of lions is called a:',
    options: ['Herd', 'Pride', 'Flock', 'Pack'],
    correctIndex: 1,
    explanation: 'The correct collective noun is pride.',
  },
  {
    id: 'eng-005',
    subject: 'English',
    question: 'Choose the correct word: "He ____ to school every day."',
    options: ['go', 'goes', 'gone', 'going'],
    correctIndex: 1,
    explanation: 'Singular third person takes goes.',
  },
  {
    id: 'math-001',
    subject: 'Mathematics',
    question: 'If x + 5 = 12, find x.',
    options: ['5', '7', '12', '17'],
    correctIndex: 1,
    explanation: 'x = 12 - 5 = 7.',
  },
  {
    id: 'math-002',
    subject: 'Mathematics',
    question: 'Simplify: 3(2x - 1).',
    options: ['6x - 1', '6x - 3', '5x - 3', '6x + 3'],
    correctIndex: 1,
    explanation: 'Distribute 3 over bracket: 6x - 3.',
  },
  {
    id: 'math-003',
    subject: 'Mathematics',
    question: 'The mean of 2, 4, 6, 8 is:',
    options: ['4', '5', '6', '7'],
    correctIndex: 1,
    explanation: 'Sum is 20, divide by 4 gives 5.',
  },
  {
    id: 'math-004',
    subject: 'Mathematics',
    question: 'Solve: 2x = 18.',
    options: ['7', '8', '9', '10'],
    correctIndex: 2,
    explanation: 'x = 9.',
  },
  {
    id: 'math-005',
    subject: 'Mathematics',
    question: 'What is 15% of 200?',
    options: ['15', '20', '30', '45'],
    correctIndex: 2,
    explanation: '0.15 × 200 = 30.',
  },
  {
    id: 'phy-001',
    subject: 'Physics',
    question: 'SI unit of force is:',
    options: ['Joule', 'Newton', 'Watt', 'Pascal'],
    correctIndex: 1,
    explanation: 'Force is measured in Newton (N).',
  },
  {
    id: 'phy-002',
    subject: 'Physics',
    question: 'Velocity is a:',
    options: ['Scalar quantity', 'Vector quantity', 'Constant', 'Derived unit'],
    correctIndex: 1,
    explanation: 'Velocity has magnitude and direction.',
  },
  {
    id: 'phy-003',
    subject: 'Physics',
    question: 'The acceleration due to gravity on Earth is approximately:',
    options: ['9.8 m/s^2', '8.9 m/s^2', '10.8 m/s^2', '7.8 m/s^2'],
    correctIndex: 0,
    explanation: 'Standard gravity is about 9.8 m/s^2.',
  },
  {
    id: 'phy-004',
    subject: 'Physics',
    question: 'A lens that converges light is called:',
    options: ['Concave', 'Convex', 'Plane', 'Divergent'],
    correctIndex: 1,
    explanation: 'Convex lenses are converging lenses.',
  },
  {
    id: 'phy-005',
    subject: 'Physics',
    question: 'Power is measured in:',
    options: ['Watt', 'Volt', 'Ampere', 'Ohm'],
    correctIndex: 0,
    explanation: 'The SI unit of power is watt.',
  },
  {
    id: 'chem-001',
    subject: 'Chemistry',
    question: 'Which of the following is an example of a chemical change?',
    options: ['Melting of ice', 'Rusting of iron', 'Boiling of water', 'Dissolving salt in water'],
    correctIndex: 1,
    explanation: 'Rusting creates a new substance.',
  },
  {
    id: 'chem-002',
    subject: 'Chemistry',
    question: 'The atomic number of oxygen is:',
    options: ['6', '7', '8', '9'],
    correctIndex: 2,
    explanation: 'Oxygen has atomic number 8.',
  },
  {
    id: 'chem-003',
    subject: 'Chemistry',
    question: 'pH less than 7 indicates a:',
    options: ['Base', 'Neutral solution', 'Acid', 'Salt'],
    correctIndex: 2,
    explanation: 'Acidic solutions have pH below 7.',
  },
  {
    id: 'chem-004',
    subject: 'Chemistry',
    question: 'The chemical symbol for sodium is:',
    options: ['S', 'So', 'Na', 'Sn'],
    correctIndex: 2,
    explanation: 'Sodium is represented by Na.',
  },
  {
    id: 'chem-005',
    subject: 'Chemistry',
    question: 'Water is composed of:',
    options: ['Hydrogen and Oxygen', 'Hydrogen and Nitrogen', 'Oxygen and Carbon', 'Nitrogen and Oxygen'],
    correctIndex: 0,
    explanation: 'H2O contains hydrogen and oxygen.',
  },
]

const ALOC_SUBJECT_TO_SLUG = {
  English: 'english',
  Mathematics: 'mathematics',
  Biology: 'biology',
  Physics: 'physics',
  Chemistry: 'chemistry',
  Literature: 'englishlit',
  Government: 'government',
  CRS: 'crk',
  IRS: 'irk',
  Geography: 'geography',
  Economics: 'economics',
  Commerce: 'commerce',
  Accounting: 'accounting',
  Insurance: 'insurance',
  'Current Affairs': 'currentaffairs',
  History: 'history',
  'Civic Education': 'civiledu',
}

const JAMB_CBT_SUBJECTS = Object.keys(ALOC_SUBJECT_TO_SLUG)
const JAMB_CBT_YEARS = Array.from({ length: 20 }, (_, index) => String(2020 - index))
const deliveredQuestionCache = new Map()
const DELIVERED_QUESTION_TTL_MS = 1000 * 60 * 60 * 6

function jambStandardCountForSubject(subject = '') {
  return subject === 'English' ? 60 : 40
}

function normalizeJambYear(rawYear) {
  const year = String(rawYear || '').trim()
  if (JAMB_CBT_YEARS.includes(year)) return year
  return JAMB_CBT_YEARS[0]
}

function uniqueSubjects(subjects = []) {
  return [...new Set(subjects.map((item) => String(item || '').trim()).filter(Boolean))]
}

function candidateYearsFrom(requestedYear) {
  const requested = String(requestedYear || '').trim()
  const requestedNum = Number(requested)
  const sorted = [...JAMB_CBT_YEARS]
    .map((item) => ({ year: item, delta: Number.isNaN(requestedNum) ? 0 : Math.abs(Number(item) - requestedNum) }))
    .sort((a, b) => a.delta - b.delta)
    .map((item) => item.year)

  const unique = []
  if (requested && JAMB_CBT_YEARS.includes(requested)) unique.push(requested)
  for (const item of sorted) {
    if (unique.includes(item)) continue
    unique.push(item)
    if (unique.length >= 2) break
  }
  return unique
}

function pickQuestions(pool, count, seedPrefix) {
  void seedPrefix
  if (!Array.isArray(pool) || pool.length === 0) return []
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(count, shuffled.length))
}

function putDeliveredQuestion(entry) {
  if (!entry?.id) return
  deliveredQuestionCache.set(entry.id, {
    ...entry,
    expiresAt: Date.now() + DELIVERED_QUESTION_TTL_MS,
  })
}

function getDeliveredQuestion(id) {
  const key = String(id || '').trim()
  if (!key) return null
  const entry = deliveredQuestionCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    deliveredQuestionCache.delete(key)
    return null
  }
  return entry
}

function normalizeAlocOptions(rawOptions) {
  if (Array.isArray(rawOptions)) {
    return rawOptions.map((item) => String(item || '').trim()).filter(Boolean)
  }

  if (!rawOptions || typeof rawOptions !== 'object') return []
  const keys = ['a', 'b', 'c', 'd']
  return keys.map((key) => String(rawOptions[key] || '').trim()).filter(Boolean)
}

function normalizeAnswerIndex(raw, optionsLength) {
  if (Number.isInteger(raw) && raw >= 0 && raw < optionsLength) return raw
  const label = String(raw || '').trim().toLowerCase()
  const map = { a: 0, b: 1, c: 2, d: 3 }
  if (Object.hasOwn(map, label) && map[label] < optionsLength) return map[label]
  return -1
}

function normalizeAlocQuestion(raw, { year, subject, uniqueId }) {
  const question = String(raw?.question || raw?.questionText || '').trim()
  const options = normalizeAlocOptions(raw?.option || raw?.options)
  const correctIndex = normalizeAnswerIndex(raw?.answer ?? raw?.correctAnswer ?? raw?.correct_option, options.length)
  if (!question || options.length < 2 || correctIndex < 0) return null

  return {
    id: uniqueId,
    baseQuestionId: uniqueId,
    sourceId: raw?.id ? String(raw.id) : uniqueId,
    subject,
    year,
    question,
    options,
    correctIndex,
    explanation: String(raw?.solution || raw?.explanation || '').trim(),
  }
}

async function fetchAlocBatch({ subjectSlug, year }) {
  if (!ALOC_ACCESS_TOKEN) return []
  if (Date.now() < alocCooldownUntil) return []
  const query = new URLSearchParams({
    subject: subjectSlug,
    year: String(year),
    type: 'utme',
  })
  const payload = await fetchJson(`${ALOC_API_BASE_URL}/m?${query.toString()}`, {
    headers: { AccessToken: ALOC_ACCESS_TOKEN },
    timeoutMs: ALOC_REQUEST_TIMEOUT_MS,
  }).catch(() => {
    alocCooldownUntil = Date.now() + 60_000
    return null
  })

  const list = Array.isArray(payload?.data) ? payload.data : []
  return list
}

async function getAlocQuestionsForSubject({ subject, year, count }) {
  const subjectSlug = ALOC_SUBJECT_TO_SLUG[subject]
  if (!subjectSlug || !ALOC_ACCESS_TOKEN) return []

  const normalized = []
  const seen = new Set()
  const yearsToTry = candidateYearsFrom(year)
  const maxRequestsPerYear = 1

  for (const yearToTry of yearsToTry) {
    let attempt = 0
    while (normalized.length < count && attempt < maxRequestsPerYear) {
      attempt += 1
      const list = await fetchAlocBatch({ subjectSlug, year: yearToTry })
      if (!list.length) break

      for (const item of list) {
        const fingerprint = `${String(item?.id || '')}|${String(item?.question || '')}`.toLowerCase()
        if (!fingerprint || seen.has(fingerprint)) continue
        seen.add(fingerprint)
        const uniqueId = `aloc-${yearToTry}-${subjectSlug}-${seen.size}`
        const mapped = normalizeAlocQuestion(item, { year: yearToTry, subject, uniqueId })
        if (mapped) normalized.push(mapped)
        if (normalized.length >= count) break
      }
    }
    if (normalized.length >= count) break
  }

  if (!normalized.length) return []
  return normalized.slice(0, Math.min(count, normalized.length))
}

function hashString(input = '') {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) - hash) + input.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

async function fetchJson(url, options = {}) {
  const { timeoutMs, ...rest } = options
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), Number(timeoutMs || REQUEST_TIMEOUT_MS))
  try {
    const response = await fetch(url, { ...rest, signal: controller.signal })
    if (!response.ok) throw new Error(`Upstream request failed (${response.status})`)
    return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

async function getLiveNews({ category, q, page, limit }) {
  // Prefer NewsData for strict Nigeria + education feed.
  if (NEWSDATA_API_KEY) {
    const categoryFilter = category === 'JAMB' ? 'jamb,utme,waec,neco' : category === 'Admissions' ? 'admission,post utme,screening' : ''
    const keywordQuery = [q, categoryFilter].filter(Boolean).join(' ')
    const params = new URLSearchParams({
      apikey: NEWSDATA_API_KEY,
      country: 'ng',
      category: 'education',
      language: 'en',
      size: String(Math.min(limit, 10)),
    })
    if (keywordQuery) params.set('q', keywordQuery)

    const payload = await fetchJson(`https://newsdata.io/api/1/news?${params.toString()}`)
    const articles = (Array.isArray(payload.results) ? payload.results : []).filter(isEducationArticle)
    const data = articles.map((article, index) => ({
      id: article.article_id || `newsdata-${page}-${index}`,
      tag: normalizeNewsTag(article.title || ''),
      category,
      title: article.title || 'Untitled',
      desc: article.description || 'No description available.',
      meta: formatNewsMeta(article.pubDate, article.source_name),
      url: article.link || '',
      imageUrl: article.image_url || '',
      content: article.content || article.description || '',
    }))

    if (data.length > 0) {
      return {
        data,
        total: data.length,
        page,
        limit,
      }
    }
  }

  // Fallback to GNews if NewsData key is absent or returned empty.
  if (!GNEWS_API_KEY) return null

  const queryParts = [q, newsQueryForCategory(category)].filter(Boolean)
  const params = new URLSearchParams({
    q: queryParts.join(' '),
    lang: 'en',
    country: 'ng',
    sortby: 'publishedAt',
    max: String(Math.min(limit, 10)),
    page: String(page),
    token: GNEWS_API_KEY,
  })

  const payload = await fetchJson(`https://gnews.io/api/v4/search?${params.toString()}`)
  const articles = (Array.isArray(payload.articles) ? payload.articles : []).filter(isEducationArticle)
  const data = articles.map((article, index) => ({
    id: `live-news-${page}-${index}`,
    tag: normalizeNewsTag(article.title || ''),
    category,
    title: article.title || 'Untitled',
    desc: article.description || 'No description available.',
    meta: formatNewsMeta(article.publishedAt, article.source?.name),
    url: article.url || '',
    imageUrl: article.image || article.image_url || article.urlToImage || '',
    content: article.content || article.description || '',
  }))

  return {
    data,
    total: Number(payload.totalArticles || data.length),
    page,
    limit,
  }
}

async function getLiveInstitutions({ q, type, page, limit }) {
  const params = new URLSearchParams({ country: 'Nigeria' })
  if (q) params.set('name', q)
  const payload = await fetchJson(`http://universities.hipolabs.com/search?${params.toString()}`)
  const list = Array.isArray(payload) ? payload : []

  const mapped = list.map((item, index) => {
    const name = item.name || 'Unnamed Institution'
    const instType = inferInstitutionType(name)
    return {
      id: `live-inst-${index}`,
      initials: initialsForName(name),
      name,
      location: item['state-province'] || 'Nigeria',
      type: instType,
      cutoff: 'N/A',
      courses: 'N/A',
    }
  })

  const filtered = mapped.filter((item) => (type === 'All' ? true : item.type === type))
  const start = (page - 1) * limit
  return {
    data: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return res.status(401).json({ message: 'Unauthorized' })

  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.userId = payload.userId
    return next()
  } catch {
    return res.status(401).json({ message: 'Invalid token' })
  }
}

function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return next()

  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.userId = payload.userId
  } catch {
    req.userId = undefined
  }
  return next()
}

function isAllowedImageHost(hostname = '') {
  const host = hostname.toLowerCase()
  if (!host) return false
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) return false
  return true
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'studyng-api',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  })
})

app.get('/api/image', async (req, res) => {
  const raw = (req.query.url || '').toString().trim()
  if (!raw) return res.status(400).send('Missing image url')

  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    return res.status(400).send('Invalid image url')
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return res.status(400).send('Invalid protocol')
  }
  if (!isAllowedImageHost(parsed.hostname)) {
    return res.status(400).send('Blocked host')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'StudyNgBot/1.0',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    })
    if (!response.ok) return res.status(404).send('Image not found')

    const contentType = response.headers.get('content-type') || 'image/jpeg'
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 'public, max-age=3600')
    const arrayBuffer = await response.arrayBuffer()
    return res.send(Buffer.from(arrayBuffer))
  } catch {
    return res.status(502).send('Failed to fetch image')
  } finally {
    clearTimeout(timeout)
  }
})

app.post('/api/auth/signup', async (req, res, next) => {
  try {
    const { fullName = '', email = '', password = '' } = req.body || {}
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      return res.status(400).json({ message: 'Full name, email and password are required.' })
    }
    if (password.trim().length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const exists = await User.findOne({ email: normalizedEmail })
    if (exists) return res.status(409).json({ message: 'Email already exists.' })

    const passwordHash = await bcrypt.hash(password.trim(), 10)
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
    })

    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: '7d' })
    return res.status(201).json({ token, user: sanitizeUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body || {}
    if (!email.trim() || !password.trim()) {
      return res.status(400).json({ message: 'Email and password are required.' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const user = await User.findOne({ email: normalizedEmail })
    if (!user) return res.status(401).json({ message: 'Invalid credentials.' })

    const isValid = await bcrypt.compare(password.trim(), user.passwordHash)
    if (!isValid) return res.status(401).json({ message: 'Invalid credentials.' })

    const token = jwt.sign({ userId: user._id.toString() }, JWT_SECRET, { expiresIn: '7d' })
    return res.json({ token, user: sanitizeUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/auth/me', authMiddleware, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found.' })
    return res.json({ user: sanitizeUser(user) })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/news', async (req, res, next) => {
  try {
    const source = (req.query.source || 'auto').toString().toLowerCase()
    const category = (req.query.category || 'All').toString()
    const q = (req.query.q || '').toString().trim()
    const page = Math.max(1, Number(req.query.page || 1))
    const limit = Math.max(1, Number(req.query.limit || 10))
    const minReadableCount = Math.min(Math.max(limit, 12), 30)

    if (source === 'live') {
      const live = await getLiveNews({ category, q: q.toLowerCase(), page, limit })
      if (live) {
        const legacy = getLegacyNewsItems({ category, q })
        const dbDocs = await News.find(filterForNews(category, q)).sort({ createdAt: -1 }).limit(minReadableCount).lean()
        const merged = mergeUniqueNews(live.data, dbDocs.map(mapNews), legacy).slice(0, minReadableCount)
        return res.json({ data: merged, total: Math.max(live.total || 0, merged.length), page, limit: minReadableCount })
      }
      return res.status(503).json({ message: 'Live news source is not configured.' })
    }

    const filter = filterForNews(category, q)

    const total = await News.countDocuments(filter)
    const docs = await News.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()

    if (source === 'auto') {
      const live = await getLiveNews({ category, q: q.toLowerCase(), page, limit }).catch(() => null)
      const legacy = getLegacyNewsItems({ category, q })
      const merged = mergeUniqueNews(docs.map(mapNews), live?.data || [], legacy)
      const data = merged.slice(0, minReadableCount)
      const totalMerged = Math.max(total, merged.length, live?.total || 0)
      return res.json({ data, total: totalMerged, page, limit: minReadableCount })
    }

    return res.json({ data: docs.map(mapNews), total, page, limit })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/institutions', async (req, res, next) => {
  try {
    const source = (req.query.source || 'db').toString().toLowerCase()
    const q = (req.query.q || '').toString().trim()
    const type = (req.query.type || 'All').toString()
    const page = Math.max(1, Number(req.query.page || 1))
    const limit = Math.max(1, Number(req.query.limit || 10))

    if (source === 'live') {
      const live = await getLiveInstitutions({ q: q.toLowerCase(), type, page, limit })
      return res.json(live)
    }

    const filter = {}
    if (type !== 'All') filter.type = type
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: regex }, { location: regex }, { type: regex }]
    }

    const total = await Institution.countDocuments(filter)
    const docs = await Institution.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()

    return res.json({ data: docs.map(mapInstitution), total, page, limit })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/jamb/cbt/config', (_req, res) => {
  return res.json({
    years: JAMB_CBT_YEARS,
    subjects: JAMB_CBT_SUBJECTS,
    standardCount: {
      english: 60,
      otherSubjects: 40,
      totalForFullExam: 180,
    },
    provider: ALOC_ACCESS_TOKEN ? 'aloc' : 'local',
    note: ALOC_ACCESS_TOKEN
      ? 'Questions are fetched from ALOC API using your AccessToken.'
      : 'ALOC_ACCESS_TOKEN not set. Using local sample question bank.',
  })
})

app.get('/api/jamb/cbt/questions', async (req, res) => {
  const mode = String(req.query.mode || 'single').toLowerCase() === 'full' ? 'full' : 'single'
  const year = normalizeJambYear(req.query.year)
  const subject = (req.query.subject || 'English').toString().trim() || 'English'
  const electiveRaw = String(req.query.electives || '')
  const electiveSubjects = uniqueSubjects(electiveRaw.split(',').map((item) => item.trim()))
  const requestedSubjects = mode === 'full'
    ? ['English', ...electiveSubjects.filter((item) => item !== 'English').slice(0, 3)]
    : [subject]

  if (mode === 'full' && requestedSubjects.length !== 4) {
    return res.status(400).json({ message: 'Full UTME mode requires English plus 3 elective subjects.' })
  }

  const all = []
  let usedRemote = false
  let requestedCount = 0
  const shortages = []
  const yearFallbacks = []
  for (const currentSubject of requestedSubjects) {
    const expectedCount = jambStandardCountForSubject(currentSubject)
    requestedCount += expectedCount
    const remote = await getAlocQuestionsForSubject({
      subject: currentSubject,
      year,
      count: expectedCount,
    })

    if (remote.length > 0) {
      usedRemote = true
      const usedYears = [...new Set(remote.map((item) => String(item.year || year)))]
      if (usedYears.length === 1 && usedYears[0] !== year) {
        yearFallbacks.push(`${currentSubject}: ${year} -> ${usedYears[0]}`)
      } else if (usedYears.length > 1 || (usedYears.length === 1 && usedYears[0] !== year)) {
        yearFallbacks.push(`${currentSubject}: mixed years (${usedYears.join(', ')})`)
      }
      const selected = remote.slice(0, expectedCount).map((item) => {
        putDeliveredQuestion(item)
        return {
          id: item.id,
          baseQuestionId: item.baseQuestionId || item.id,
          subject: item.subject,
          year: item.year,
          question: item.question,
          options: item.options,
        }
      })
      all.push(...selected)
      if (selected.length < expectedCount) {
        shortages.push(`${currentSubject}: ${selected.length}/${expectedCount}`)
      }
      continue
    }

    const pool = JAMB_QUESTION_BANK
      .filter((item) => item.subject === currentSubject)
      .map((item) => ({ ...item, year }))
    if (!pool.length) return res.status(400).json({ message: `No questions available for ${currentSubject} (${year}).` })

    const selected = pickQuestions(pool, expectedCount, `${year}-${currentSubject.toLowerCase().replace(/\s+/g, '-')}`)
      .map((item) => ({
        id: item.id,
        baseQuestionId: item.baseQuestionId || item.id,
        subject: item.subject,
        year,
        question: item.question,
        options: item.options,
      }))
    all.push(...selected)
    if (selected.length < expectedCount) {
      shortages.push(`${currentSubject}: ${selected.length}/${expectedCount}`)
    }
  }

  const questions = [...all].sort(() => Math.random() - 0.5)
  const totalQuestions = questions.length
  return res.json({
    mode,
    year,
    subject: mode === 'single' ? subject : 'Mixed',
    subjects: requestedSubjects,
    requestedCount,
    count: totalQuestions,
    standardCount: requestedCount,
    sampleOnly: !usedRemote,
    source: usedRemote ? 'aloc' : 'local',
    warning: shortages.length
      ? `Unique questions are limited for selected setup (${shortages.join(', ')}). Repeats were removed.`
      : '',
    yearFallback: yearFallbacks.length
      ? `Exact year data was limited. Used nearest available year(s): ${yearFallbacks.join('; ')}.`
      : '',
    questions,
  })
})

app.post('/api/jamb/cbt/submit', optionalAuth, async (req, res, next) => {
  try {
    const { subject = 'English', answers = [], durationSec = 0 } = req.body || {}
    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ message: 'Answers are required.' })
    }

    const byId = new Map(JAMB_QUESTION_BANK.map((q) => [q.id, q]))
    const review = answers.map((entry) => {
      const lookupId = String(entry.baseQuestionId || entry.questionId || '').trim()
      const delivered = getDeliveredQuestion(lookupId) || getDeliveredQuestion(entry.questionId)
      const q = byId.get(lookupId)
      if (!delivered && !q) return null
      const selectedIndex = Number(entry.selectedIndex)
      const correctIndex = delivered ? delivered.correctIndex : q.correctIndex
      const isCorrect = selectedIndex === correctIndex
      return {
        questionId: lookupId,
        question: delivered ? delivered.question : q.question,
        options: delivered ? delivered.options : q.options,
        selectedIndex,
        correctIndex,
        isCorrect,
        explanation: delivered ? delivered.explanation : q.explanation,
      }
    }).filter(Boolean)

    const totalQuestions = review.length
    const correctAnswers = review.filter((item) => item.isCorrect).length
    const scorePercent = totalQuestions ? Number(((correctAnswers / totalQuestions) * 100).toFixed(1)) : 0

    await CbtAttempt.create({
      userId: req.userId,
      subject,
      totalQuestions,
      correctAnswers,
      scorePercent,
      durationSec: Math.max(0, Number(durationSec || 0)),
      answers: review.map((item) => ({
        questionId: item.questionId,
        selectedIndex: item.selectedIndex,
        isCorrect: item.isCorrect,
      })),
    })

    return res.json({
      subject,
      totalQuestions,
      correctAnswers,
      scorePercent,
      review,
      recommendation: scorePercent >= 70 ? 'Great work. Keep practicing mixed subjects.' : 'Focus on weak topics and retry this subject.',
    })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/jamb/subject-combination', (req, res) => {
  const course = (req.query.course || '').toString().trim()
  if (!course) {
    return res.json({ courses: Object.keys(JAMB_SUBJECT_COMBINATIONS) })
  }
  const key = Object.keys(JAMB_SUBJECT_COMBINATIONS).find((name) => name.toLowerCase() === course.toLowerCase())
  if (!key) return res.status(404).json({ message: 'Course not found in subject-combination directory.' })
  return res.json({ course: key, subjects: JAMB_SUBJECT_COMBINATIONS[key] })
})

app.get('/api/jamb/syllabus', (req, res) => {
  const subject = (req.query.subject || '').toString().trim()
  if (!subject) return res.json({ subjects: Object.keys(JAMB_SYLLABUS) })
  const key = Object.keys(JAMB_SYLLABUS).find((name) => name.toLowerCase() === subject.toLowerCase())
  if (!key) return res.status(404).json({ message: 'Subject not found in syllabus directory.' })
  return res.json({ subject: key, topics: JAMB_SYLLABUS[key] })
})

app.post('/api/jamb/result-checker', (req, res) => {
  const { registrationNumber = '', examYear = '' } = req.body || {}
  const reg = registrationNumber.toString().trim().toUpperCase()
  const year = Number(examYear)
  if (!reg || !year) return res.status(400).json({ message: 'registrationNumber and examYear are required.' })
  const seed = hashString(`${reg}-${year}`)
  const score = 140 + (seed % 221)
  return res.json({
    registrationNumber: reg,
    examYear: year,
    score,
    status: score >= 180 ? 'Eligible for most institutions' : 'Below common cut-off',
  })
})

app.post('/api/jamb/admission-status', (req, res) => {
  const { registrationNumber = '', institution = '', course = '' } = req.body || {}
  const reg = registrationNumber.toString().trim().toUpperCase()
  const school = institution.toString().trim()
  const chosenCourse = course.toString().trim()
  if (!reg || !school) return res.status(400).json({ message: 'registrationNumber and institution are required.' })

  const states = ['Admitted', 'Pending', 'Not Admitted']
  const seed = hashString(`${reg}-${school}-${chosenCourse}`)
  const status = states[seed % states.length]
  return res.json({
    registrationNumber: reg,
    institution: school,
    course: chosenCourse || 'N/A',
    status,
    message: status === 'Admitted'
      ? 'Congratulations, proceed to acceptance on CAPS.'
      : status === 'Pending'
        ? 'Your admission decision is still in progress.'
        : 'No admission offered yet. Continue monitoring CAPS updates.',
  })
})

app.get('/api/jamb/analytics', optionalAuth, async (req, res, next) => {
  try {
    const filter = req.userId ? { userId: req.userId } : {}
    const attempts = await CbtAttempt.find(filter).sort({ createdAt: -1 }).limit(30).lean()
    const bySubject = {}
    for (const item of attempts) {
      if (!bySubject[item.subject]) bySubject[item.subject] = { attempts: 0, avgScore: 0 }
      bySubject[item.subject].attempts += 1
      bySubject[item.subject].avgScore += item.scorePercent
    }
    Object.keys(bySubject).forEach((subject) => {
      bySubject[subject].avgScore = Number((bySubject[subject].avgScore / bySubject[subject].attempts).toFixed(1))
    })

    const totalAttempts = attempts.length
    const averageScore = totalAttempts
      ? Number((attempts.reduce((sum, item) => sum + item.scorePercent, 0) / totalAttempts).toFixed(1))
      : 0
    const bestScore = totalAttempts ? Math.max(...attempts.map((item) => item.scorePercent)) : 0

    return res.json({
      summary: { totalAttempts, averageScore, bestScore },
      bySubject,
      recent: attempts.map((item) => ({
        id: item._id.toString(),
        subject: item.subject,
        scorePercent: item.scorePercent,
        totalQuestions: item.totalQuestions,
        correctAnswers: item.correctAnswers,
        durationSec: item.durationSec,
        createdAt: item.createdAt,
      })),
    })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/dashboard/stats', authMiddleware, async (_req, res, next) => {
  try {
    const [users, news, institutions, newsletterSubscribers, quizAttempts, cbtAttempts, latestNews, latestInstitutions] = await Promise.all([
      User.countDocuments(),
      News.countDocuments(),
      Institution.countDocuments(),
      NewsletterSubscriber.countDocuments(),
      QuizAttempt.countDocuments(),
      CbtAttempt.countDocuments(),
      News.find().sort({ createdAt: -1 }).limit(5).lean(),
      Institution.find().sort({ createdAt: -1 }).limit(5).lean(),
    ])

    return res.json({
      stats: { users, news, institutions, newsletterSubscribers, quizAttempts, cbtAttempts },
      latestNews: latestNews.map(mapNews),
      latestInstitutions: latestInstitutions.map(mapInstitution),
    })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/news', authMiddleware, async (req, res, next) => {
  try {
    const { title = '', desc = '', tag = '', category = 'All', meta = '', url = '', imageUrl = '', content = '' } = req.body || {}
    if (!title.trim() || !desc.trim() || !tag.trim()) {
      return res.status(400).json({ message: 'title, desc and tag are required.' })
    }

    const item = await News.create({
      title: title.trim(),
      desc: desc.trim(),
      tag: tag.trim(),
      category,
      meta: meta.trim() || `${new Date().toISOString().slice(0, 10)} | Community`,
      url: String(url).trim(),
      imageUrl: String(imageUrl).trim(),
      content: String(content).trim() || desc.trim(),
    })
    return res.status(201).json({ item: mapNews(item) })
  } catch (error) {
    return next(error)
  }
})

app.patch('/api/news/:id', authMiddleware, async (req, res, next) => {
  try {
    const updates = { ...req.body }
    if (typeof updates.title === 'string') updates.title = updates.title.trim()
    if (typeof updates.desc === 'string') updates.desc = updates.desc.trim()
    if (typeof updates.tag === 'string') updates.tag = updates.tag.trim()
    if (typeof updates.meta === 'string') updates.meta = updates.meta.trim()

    const item = await News.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
    if (!item) return res.status(404).json({ message: 'News item not found.' })
    return res.json({ item: mapNews(item) })
  } catch (error) {
    return next(error)
  }
})

app.delete('/api/news/:id', authMiddleware, async (req, res, next) => {
  try {
    const item = await News.findByIdAndDelete(req.params.id)
    if (!item) return res.status(404).json({ message: 'News item not found.' })
    return res.json({ message: 'News item deleted.' })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/institutions', authMiddleware, async (req, res, next) => {
  try {
    const { name = '', location = '', type = 'Private', cutoff = 'N/A', courses = 'N/A', initials = '' } = req.body || {}
    if (!name.trim() || !location.trim()) {
      return res.status(400).json({ message: 'name and location are required.' })
    }

    const item = await Institution.create({
      name: name.trim(),
      location: location.trim(),
      type,
      cutoff: String(cutoff).trim() || 'N/A',
      courses: String(courses).trim() || 'N/A',
      initials: initials.trim() || initialsForName(name),
    })
    return res.status(201).json({ item: mapInstitution(item) })
  } catch (error) {
    return next(error)
  }
})

app.patch('/api/institutions/:id', authMiddleware, async (req, res, next) => {
  try {
    const updates = { ...req.body }
    if (typeof updates.name === 'string') updates.name = updates.name.trim()
    if (typeof updates.location === 'string') updates.location = updates.location.trim()
    if (typeof updates.initials === 'string') updates.initials = updates.initials.trim()
    if (typeof updates.cutoff === 'string') updates.cutoff = updates.cutoff.trim()
    if (typeof updates.courses === 'string') updates.courses = updates.courses.trim()
    if (!updates.initials && updates.name) updates.initials = initialsForName(updates.name)

    const item = await Institution.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
    if (!item) return res.status(404).json({ message: 'Institution not found.' })
    return res.json({ item: mapInstitution(item) })
  } catch (error) {
    return next(error)
  }
})

app.delete('/api/institutions/:id', authMiddleware, async (req, res, next) => {
  try {
    const item = await Institution.findByIdAndDelete(req.params.id)
    if (!item) return res.status(404).json({ message: 'Institution not found.' })
    return res.json({ message: 'Institution deleted.' })
  } catch (error) {
    return next(error)
  }
})

app.get('/api/quiz/daily', (_req, res) => {
  const quiz = {
    id: 'chem-001',
    subject: 'Chemistry',
    question: 'Which of the following is an example of a chemical change?',
    options: ['Melting of ice', 'Rusting of iron', 'Boiling of water', 'Dissolving salt in water'],
  }
  return res.json({ quiz })
})

app.post('/api/quiz/submit', optionalAuth, async (req, res, next) => {
  try {
    const { quizId = '', answerIndex = -1 } = req.body || {}
    if (!quizId) return res.status(400).json({ message: 'quizId is required.' })
    if (Number.isNaN(Number(answerIndex))) return res.status(400).json({ message: 'answerIndex is required.' })

    const correctIndex = 1
    const isCorrect = Number(answerIndex) === correctIndex

    await QuizAttempt.create({
      quizId,
      answerIndex: Number(answerIndex),
      isCorrect,
      userId: req.userId,
    })

    return res.json({
      isCorrect,
      correctIndex,
      correctAnswer: 'Rusting of iron',
    })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/newsletter/subscribe', async (req, res, next) => {
  try {
    const { email = '' } = req.body || {}
    const normalizedEmail = email.trim().toLowerCase()
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    if (!emailOk) return res.status(400).json({ message: 'Enter a valid email address.' })

    const exists = await NewsletterSubscriber.findOne({ email: normalizedEmail })
    if (exists) return res.status(409).json({ message: 'Email already subscribed.' })

    await NewsletterSubscriber.create({ email: normalizedEmail })
    return res.status(201).json({ message: 'Subscribed successfully.' })
  } catch (error) {
    return next(error)
  }
})

app.use((error, _req, res, _next) => {
  void _next
  if (error?.name === 'ValidationError') {
    return res.status(400).json({ message: error.message })
  }
  if (error?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource id.' })
  }
  console.error(error)
  return res.status(500).json({ message: 'Internal server error.' })
})

async function seedIfEmpty() {
  const [newsCount, institutionCount] = await Promise.all([
    News.countDocuments(),
    Institution.countDocuments(),
  ])
  if (newsCount > 0 && institutionCount > 0) return

  let legacy = { news: [], institutions: [] }
  try {
    if (fs.existsSync(dbPath)) {
      legacy = JSON.parse(fs.readFileSync(dbPath, 'utf8'))
    }
  } catch {
    legacy = { news: [], institutions: [] }
  }

  if (newsCount === 0 && Array.isArray(legacy.news) && legacy.news.length) {
    await News.insertMany(legacy.news.map((item) => ({
      tag: item.tag,
      category: item.category,
      title: item.title,
      desc: item.desc,
      meta: item.meta,
    })))
  }

  if (institutionCount === 0 && Array.isArray(legacy.institutions) && legacy.institutions.length) {
    await Institution.insertMany(legacy.institutions.map((item) => ({
      initials: item.initials,
      name: item.name,
      location: item.location,
      type: item.type,
      cutoff: item.cutoff,
      courses: item.courses,
    })))
  }
}

async function start() {
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_DB_NAME })
  await seedIfEmpty()
  app.listen(PORT, () => {
    console.log(`StudyNg API running on http://localhost:${PORT}`)
  })
}

start().catch((error) => {
  console.error('Failed to start API server:', error)
  process.exit(1)
})
