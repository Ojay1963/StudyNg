import { useEffect, useMemo, useState } from 'react'
import './App.css'
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import {
  FiBarChart2,
  FiBook,
  FiBookOpen,
  FiCheckCircle,
  FiChevronRight,
  FiExternalLink,
  FiGrid,
  FiMapPin,
  FiPlay,
  FiSearch,
  FiUsers,
} from 'react-icons/fi'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api'
const TOKEN_KEY = 'studyng_token'

const quickAccess = [
  { label: 'JAMB CBT Practice', to: '/jamb-tools' },
  { label: 'Post-UTME Past Questions', to: '/news' },
  { label: 'Admission Status Checker', to: '/jamb-tools' },
  { label: 'Scholarships 2024', to: '/news' },
  { label: 'School Hostel Finder', to: '/institutions' },
]

const trendingSchools = [
  { initials: 'Un', name: 'University of Lagos', meta: 'Lagos • Federal' },
  { initials: 'Co', name: 'Covenant University', meta: 'Ota • Private' },
  { initials: 'Ah', name: 'Ahmadu Bello University', meta: 'Zaria • Federal' },
  { initials: 'La', name: 'Lagos State University', meta: 'Ojo • State' },
]

const subjects = [
  { title: 'Mathematics', count: '120 Topics' },
  { title: 'English Language', count: '85 Topics' },
  { title: 'Physics', count: '94 Topics' },
  { title: 'Chemistry', count: '105 Topics' },
  { title: 'Biology', count: '110 Topics' },
  { title: 'Economics', count: '76 Topics' },
  { title: 'Government', count: '68 Topics' },
  { title: 'Literature', count: '54 Topics' },
]

const jambTools = [
  { title: 'CBT Practice', desc: 'Practice with over 20,000 past questions in a real JAMB interface simulation.', action: 'Start Practice', icon: <FiGrid /> },
  { title: 'Result Checker', desc: 'Check your Original JAMB Result for any year with ease.', action: 'Check Result', icon: <FiCheckCircle /> },
  { title: 'Admission Status', desc: 'Check your admission status on JAMB CAPS and school portals.', action: 'Check Status', icon: <FiUsers /> },
  { title: 'Subject Combination', desc: 'Verify the correct subject combination for your desired course.', action: 'View Combinations', icon: <FiBookOpen /> },
  { title: 'Syllabus', desc: 'Access the official JAMB syllabus for all subjects for 2024/2025.', action: 'View Syllabus', icon: <FiBook /> },
  { title: 'Performance Analytics', desc: 'Track your progress and see areas where you need improvement.', action: 'View Stats', icon: <FiBarChart2 /> },
]

const LOCAL_CBT_QUESTION_BANK = {
  English: [
    { id: 'eng-local-1', question: 'Choose the option nearest in meaning to "meticulous".', options: ['Careless', 'Careful', 'Hasty', 'Unclear'], correctIndex: 1, explanation: 'Meticulous means very careful and precise.' },
    { id: 'eng-local-2', question: 'Identify the correctly punctuated sentence.', options: ['Lets eat, grandma.', 'Let’s eat grandma.', 'Let’s eat, grandma.', 'Lets eat grandma'], correctIndex: 2, explanation: 'Comma placement changes the meaning; option C is correct.' },
    { id: 'eng-local-3', question: 'The antonym of "scarce" is:', options: ['Rare', 'Limited', 'Plentiful', 'Insufficient'], correctIndex: 2, explanation: 'Plentiful is the opposite of scarce.' },
    { id: 'eng-local-4', question: 'A group of lions is called a:', options: ['Herd', 'Pride', 'Flock', 'Pack'], correctIndex: 1, explanation: 'The correct collective noun is pride.' },
    { id: 'eng-local-5', question: 'Choose the correct word: "He ____ to school every day."', options: ['go', 'goes', 'gone', 'going'], correctIndex: 1, explanation: 'Singular third person takes goes.' },
  ],
  Mathematics: [
    { id: 'math-local-1', question: 'If x + 5 = 12, find x.', options: ['5', '7', '12', '17'], correctIndex: 1, explanation: 'x = 12 - 5 = 7.' },
    { id: 'math-local-2', question: 'Simplify: 3(2x - 1).', options: ['6x - 1', '6x - 3', '5x - 3', '6x + 3'], correctIndex: 1, explanation: 'Distribute 3 over bracket: 6x - 3.' },
    { id: 'math-local-3', question: 'The mean of 2, 4, 6, 8 is:', options: ['4', '5', '6', '7'], correctIndex: 1, explanation: 'Sum is 20, divide by 4 gives 5.' },
    { id: 'math-local-4', question: 'Solve: 2x = 18.', options: ['7', '8', '9', '10'], correctIndex: 2, explanation: 'x = 9.' },
    { id: 'math-local-5', question: 'What is 15% of 200?', options: ['15', '20', '30', '45'], correctIndex: 2, explanation: '0.15 × 200 = 30.' },
  ],
  Physics: [
    { id: 'phy-local-1', question: 'SI unit of force is:', options: ['Joule', 'Newton', 'Watt', 'Pascal'], correctIndex: 1, explanation: 'Force is measured in Newton (N).' },
    { id: 'phy-local-2', question: 'Velocity is a:', options: ['Scalar quantity', 'Vector quantity', 'Constant', 'Derived unit'], correctIndex: 1, explanation: 'Velocity has magnitude and direction.' },
    { id: 'phy-local-3', question: 'The acceleration due to gravity on Earth is approximately:', options: ['9.8 m/s^2', '8.9 m/s^2', '10.8 m/s^2', '7.8 m/s^2'], correctIndex: 0, explanation: 'Standard gravity is about 9.8 m/s^2.' },
    { id: 'phy-local-4', question: 'A lens that converges light is called:', options: ['Concave', 'Convex', 'Plane', 'Divergent'], correctIndex: 1, explanation: 'Convex lenses are converging lenses.' },
    { id: 'phy-local-5', question: 'Power is measured in:', options: ['Watt', 'Volt', 'Ampere', 'Ohm'], correctIndex: 0, explanation: 'The SI unit of power is watt.' },
  ],
  Chemistry: [
    { id: 'chem-local-1', question: 'Which of the following is an example of a chemical change?', options: ['Melting of ice', 'Rusting of iron', 'Boiling of water', 'Dissolving salt in water'], correctIndex: 1, explanation: 'Rusting creates a new substance.' },
    { id: 'chem-local-2', question: 'The atomic number of oxygen is:', options: ['6', '7', '8', '9'], correctIndex: 2, explanation: 'Oxygen has atomic number 8.' },
    { id: 'chem-local-3', question: 'pH less than 7 indicates a:', options: ['Base', 'Neutral solution', 'Acid', 'Salt'], correctIndex: 2, explanation: 'Acidic solutions have pH below 7.' },
    { id: 'chem-local-4', question: 'The chemical symbol for sodium is:', options: ['S', 'So', 'Na', 'Sn'], correctIndex: 2, explanation: 'Sodium is represented by Na.' },
    { id: 'chem-local-5', question: 'Water is composed of:', options: ['Hydrogen and Oxygen', 'Hydrogen and Nitrogen', 'Oxygen and Carbon', 'Nitrogen and Oxygen'], correctIndex: 0, explanation: 'H2O contains hydrogen and oxygen.' },
  ],
}

function getLocalCbtQuestions(subject, count) {
  const pool = LOCAL_CBT_QUESTION_BANK[subject] || []
  if (!pool.length) return []
  const target = Math.max(1, Number(count || 1))
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(target, shuffled.length)).map(({ id, question, options }) => ({ id, question, options, subject }))
}

const DEFAULT_CBT_SUBJECTS = ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government', 'Literature', 'CRS', 'IRS', 'Geography', 'Commerce', 'Agricultural Science']
const DEFAULT_CBT_YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020']

function standardCountForSubject(subject = '') {
  return subject === 'English' ? 60 : 40
}

function truncateText(text = '', max = 220) {
  const clean = String(text || '').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max).trimEnd()}...`
}

function getImageSrc(url = '') {
  const value = String(url || '').trim()
  if (!value) return ''
  return `${API_BASE_URL}/image?url=${encodeURIComponent(value)}`
}

async function api(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  } catch {
    throw new Error('Cannot reach API server. Run both frontend and backend with npm run dev:full.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Request failed')
  return data
}

function Topbar({ user, onLogout }) {
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')

  const onSearch = (event) => {
    event.preventDefault()
    const value = searchTerm.trim()
    if (!value) return
    navigate(`/news?q=${encodeURIComponent(value)}`)
    setSearchTerm('')
  }

  return (
    <header className="topbar">
      <Link className="logo" to="/">
        <span className="logo-icon">S</span>
        <span>StudyNg</span>
      </Link>
      <nav className="nav">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/news">News</NavLink>
        <NavLink to="/classroom">Classroom</NavLink>
        <NavLink to="/institutions">Institutions</NavLink>
        <NavLink to="/jamb-tools">JAMB Tools</NavLink>
        {user && <NavLink to="/dashboard">Dashboard</NavLink>}
      </nav>
      <div className="topbar-actions">
        <form className="search" onSubmit={onSearch}>
          <FiSearch />
          <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search news..." />
        </form>
        {user ? (
          <>
            <span className="user-pill">{user.fullName}</span>
            <Link className="link-btn" to="/profile">Profile</Link>
            <button className="link-btn" type="button" onClick={onLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link className="link-btn" to="/login">Login</Link>
            <Link className="primary-btn" to="/signup">Sign Up</Link>
          </>
        )}
      </div>
    </header>
  )
}

function QuizCard({ quizName }) {
  const [quiz, setQuiz] = useState(null)
  const [selected, setSelected] = useState(-1)
  const [status, setStatus] = useState('')

  useEffect(() => {
    api('/quiz/daily')
      .then((res) => setQuiz(res.quiz))
      .catch((err) => setStatus(err.message))
  }, [])

  const submit = async () => {
    if (!quiz || selected < 0) return
    try {
      const res = await api('/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({ quizId: quiz.id, answerIndex: selected }),
      })
      setStatus(res.isCorrect ? 'Correct answer.' : `Incorrect. Correct answer: ${res.correctAnswer}.`)
    } catch (err) {
      setStatus(err.message)
    }
  }

  return (
    <div className="card">
      <div className="quiz-header">
        <h4>Daily Quiz</h4>
        <span className="tag orange">{quiz?.subject || 'Chemistry'}</span>
      </div>
      <p className="quiz-q">{quiz?.question || 'Loading quiz...'}</p>
      <div className="quiz-options">
        {(quiz?.options || []).map((option, index) => (
          <label key={option}>
            <input type="radio" name={quizName} checked={selected === index} onChange={() => setSelected(index)} />
            {option}
          </label>
        ))}
      </div>
      <div className="quiz-footer">
        <span>Daily challenge</span>
        <button className="link-btn green" type="button" onClick={submit}>Submit</button>
      </div>
      {status && <p className="status-msg">{status}</p>}
    </div>
  )
}

function Sidebar() {
  return (
    <aside className="news-sidebar">
      <div className="card">
        <h4>Quick Access</h4>
        <ul>
          {quickAccess.map((item) => (
            <li key={item.label}>
              <Link to={item.to} className="row-link">{item.label}<FiChevronRight /></Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <h4>Trending Schools</h4>
        <ul className="school-list">
          {trendingSchools.map((item) => (
            <li key={item.name}>
              <span className="badge">{item.initials}</span>
              <div><strong>{item.name}</strong><span>{item.meta}</span></div>
            </li>
          ))}
        </ul>
        <Link className="link-btn green" to="/institutions">View All Schools</Link>
      </div>
      <QuizCard quizName="sidebar-quiz" />
      <div className="card ad"><p>Advertisement</p><span>300x250 Banner</span></div>
    </aside>
  )
}

function NewsList({ items, canLoadMore, onLoadMore }) {
  return (
    <div className="news-main">
      {items.map((item) => (
        <article className="news-card" key={item.id}>
          {item.imageUrl ? (
            <img
              className="news-image"
              src={item.imageUrl}
              alt={item.title}
              loading="lazy"
              onError={(event) => {
                const img = event.currentTarget
                if (img.dataset.fallbackTried === '1') {
                  img.onerror = null
                  img.src = '/vite.svg'
                  return
                }
                img.dataset.fallbackTried = '1'
                img.src = getImageSrc(item.imageUrl)
              }}
            />
          ) : (
            <div className="news-image" />
          )}
          <div className="news-body">
            <span className="tag">{item.tag}</span>
            <h3>
              {item.url ? (
                <a className="news-title-link" href={item.url} target="_blank" rel="noreferrer">
                  {item.title} <FiExternalLink />
                </a>
              ) : (
                item.title
              )}
            </h3>
            <p>{truncateText(item.content || item.desc)}</p>
            <div className="news-meta"><span>{item.meta}</span></div>
            {item.url && (
              <a className="link-btn green read-link" href={item.url} target="_blank" rel="noreferrer">
                Read Full Article <FiExternalLink />
              </a>
            )}
          </div>
        </article>
      ))}
      {items.length === 0 && <div className="card empty-state">No news found.</div>}
      {canLoadMore && <button className="outline-btn" type="button" onClick={onLoadMore}>Load More News</button>}
    </div>
  )
}

function HomePage() {
  const [news, setNews] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    api('/news?limit=12')
      .then((res) => {
        setNews(res.data)
        setError('')
      })
      .catch((err) => {
        setNews([])
        setError(err.message)
      })
  }, [])

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <span className="pill">Admissions 2024/2025</span>
          <h1>Get the Latest Educational News &amp; Resources in Nigeria</h1>
          <p>Join Nigeria&apos;s largest student community. Access past questions, admission updates, and connect with other students.</p>
          <div className="hero-actions">
            <Link className="primary-btn" to="/classroom">Start Learning</Link>
            <Link className="ghost-btn" to="/jamb-tools">Check Admission Status</Link>
          </div>
        </div>
        <div className="hero-card">
          <div className="hero-card-item"><span className="icon">P</span><div><h4>Past Questions</h4><p>Over 50,000+ available</p></div></div>
          <div className="hero-card-item"><span className="icon">S</span><div><h4>School Finder</h4><p>Find your dream school</p></div></div>
          <div className="hero-card-item"><span className="icon">C</span><div><h4>Community</h4><p>Ask questions, get answers</p></div></div>
        </div>
      </section>
      <section className="section news-section">
        <div className="section-header"><span className="section-title">Latest News</span></div>
        {error && <div className="card status-msg">{error}</div>}
        <div className="news-layout"><NewsList items={news} canLoadMore={false} /><Sidebar /></div>
      </section>
    </>
  )
}

function NewsPage() {
  const [params] = useSearchParams()
  const [selectedTab, setSelectedTab] = useState('All')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const q = (params.get('q') || '').trim()

  useEffect(() => {
    const query = new URLSearchParams({
      category: selectedTab,
      q,
      page: String(page),
      limit: '12',
    })
    api(`/news?${query.toString()}`)
      .then((res) => {
        setTotal(res.total)
        setItems((prev) => (page === 1 ? res.data : [...prev, ...res.data]))
        setError('')
      })
      .catch((err) => {
        setError(err.message)
        if (page === 1) setItems([])
      })
  }, [selectedTab, q, page])

  return (
    <section className="section news-section">
      <div className="section-header">
        <div>
          <span className="section-title">Education News</span>
          {q && <p className="section-subtitle">Search: &quot;{q}&quot;</p>}
        </div>
        <div className="section-tabs">
          {['All', 'Admissions', 'JAMB'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tab ${tab === selectedTab ? 'active' : ''}`}
              onClick={() => {
                setSelectedTab(tab)
                setPage(1)
                setItems([])
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="card status-msg">{error}</div>}
      <div className="news-layout">
        <NewsList items={items} canLoadMore={items.length < total} onLoadMore={() => setPage((p) => p + 1)} />
        <Sidebar />
      </div>
    </section>
  )
}

function ClassroomPage() {
  const [subjectQuery, setSubjectQuery] = useState('')
  const filteredSubjects = useMemo(() => subjects.filter((item) => item.title.toLowerCase().includes(subjectQuery.toLowerCase())), [subjectQuery])

  return (
    <section className="section classroom">
      <div className="classroom-hero">
        <div>
          <span className="pill light">StudyNg Classroom</span>
          <h2>Access comprehensive study materials, video lessons, and quizzes.</h2>
          <p>Prepare for WAEC, NECO, and JAMB with confidence.</p>
        </div>
        <div className="classroom-image"><span>Featured Lesson</span></div>
      </div>
      <div className="classroom-layout">
        <div className="subjects">
          <div className="section-header small">
            <h3>Browse Subjects</h3>
            <div className="search mini-search"><FiSearch /><input placeholder="Find subject" value={subjectQuery} onChange={(e) => setSubjectQuery(e.target.value)} /></div>
          </div>
          <div className="subject-grid">
            {filteredSubjects.map((subject) => (
              <div className="subject-card" key={subject.title}>
                <div className="subject-icon"><FiBookOpen /></div>
                <div><h4>{subject.title}</h4><p>Detailed notes, examples, and practice questions.</p><span className="subtle">View Topics</span></div>
                <span className="topic-count">{subject.count}</span>
              </div>
            ))}
          </div>
        </div>
        <Sidebar />
      </div>
    </section>
  )
}

function InstitutionsPage() {
  const [query, setQuery] = useState('')
  const [selectedType, setSelectedType] = useState('All')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const search = new URLSearchParams({
      q: query,
      type: selectedType,
      page: String(page),
      limit: '4',
    })
    api(`/institutions?${search.toString()}`)
      .then((res) => {
        setTotal(res.total)
        setItems((prev) => (page === 1 ? res.data : [...prev, ...res.data]))
        setError('')
      })
      .catch((err) => {
        setError(err.message)
        if (page === 1) setItems([])
      })
  }, [query, selectedType, page])

  return (
    <section className="section institutions">
      <div className="section-header">
        <div>
          <span className="section-title">Institutions in Nigeria</span>
          <p className="section-subtitle">Find detailed information about Universities, Polytechnics, and Colleges.</p>
        </div>
      </div>
      <div className="inst-controls">
        <div className="search wide">
          <FiSearch />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
              setItems([])
            }}
            placeholder="Search by school name..."
          />
        </div>
        <select
          className="ghost-btn select-field"
          value={selectedType}
          onChange={(e) => {
            setSelectedType(e.target.value)
            setPage(1)
            setItems([])
          }}
        >
          <option value="All">All Types</option>
          <option value="Federal">Federal</option>
          <option value="State">State</option>
          <option value="Private">Private</option>
        </select>
      </div>
      {error && <div className="card status-msg">{error}</div>}
      <div className="institutions-layout">
        <div className="institutions-list">
          {items.map((inst) => (
            <div className="institution-card" key={inst.id}>
              <div className="badge lg">{inst.initials}</div>
              <div className="inst-body"><h4>{inst.name}</h4><p><FiMapPin /> {inst.location} • {inst.type}</p></div>
              <div className="inst-tags"><span className="pill green">Cut-off: {inst.cutoff}</span><span className="pill blue">{inst.courses} Courses</span></div>
            </div>
          ))}
          {items.length === 0 && <div className="card empty-state">No institutions match your criteria.</div>}
          {items.length < total && <button className="outline-btn" type="button" onClick={() => setPage((p) => p + 1)}>Load More Schools</button>}
        </div>
        <Sidebar />
      </div>
    </section>
  )
}

function JambCountdown() {
  const examDate = new Date('2026-05-10T08:00:00')
  const now = new Date()
  const remainingMs = Math.max(0, examDate - now)
  const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24))
  const hours = Math.floor((remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60))

  return (
    <div className="countdown">
      <div className="countdown-text"><h3>JAMB 2026 Exam Countdown</h3><div className="timer"><div><span>{days}</span><small>Days</small></div><div><span>{hours}</span><small>Hours</small></div><div><span>{mins}</span><small>Mins</small></div></div></div>
      <div className="countdown-image"><button className="play" type="button"><FiPlay /></button></div>
    </div>
  )
}

function JambToolNav() {
  const tools = [
    { title: 'CBT Practice', to: '/jamb-tools/cbt-practice' },
    { title: 'Result Checker', to: '/jamb-tools/result-checker' },
    { title: 'Admission Status', to: '/jamb-tools/admission-status' },
    { title: 'Subject Combination', to: '/jamb-tools/subject-combination' },
    { title: 'Syllabus', to: '/jamb-tools/syllabus' },
    { title: 'Performance Analytics', to: '/jamb-tools/analytics' },
  ]

  return (
    <div className="jamb-grid">
      {tools.map((tool, index) => (
        <Link className="tool-card tool-button" key={tool.title} to={tool.to}>
          <div className="tool-icon">{jambTools[index].icon}</div>
          <h4>{tool.title}</h4>
          <p>{jambTools[index].desc}</p>
          <span className="link-btn green">{jambTools[index].action}</span>
        </Link>
      ))}
    </div>
  )
}

function JambToolsPage() {
  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">UTME 2026 Ready</span><h2>Essential JAMB Tools</h2></div>
      <JambToolNav />
      <JambCountdown />
    </section>
  )
}

function JambCbtPracticePage() {
  const [message, setMessage] = useState('')
  const [cbtConfig, setCbtConfig] = useState({
    mode: 'single',
    year: '2026',
    subject: 'English',
    electives: ['Mathematics', 'Physics', 'Chemistry'],
    durationMin: 120,
  })
  const [cbtMeta, setCbtMeta] = useState({
    years: DEFAULT_CBT_YEARS,
    subjects: DEFAULT_CBT_SUBJECTS,
  })
  const [cbtQuestions, setCbtQuestions] = useState([])
  const [cbtAnswers, setCbtAnswers] = useState({})
  const [cbtIndex, setCbtIndex] = useState(0)
  const [cbtResult, setCbtResult] = useState(null)
  const [timeLeftSec, setTimeLeftSec] = useState(0)
  const [isCbtRunning, setIsCbtRunning] = useState(false)
  const [isStartingCbt, setIsStartingCbt] = useState(false)

  const currentQuestion = cbtQuestions[cbtIndex]
  const answeredCount = cbtQuestions.reduce((count, item) => (Number.isInteger(cbtAnswers[item.id]) ? count + 1 : count), 0)
  const availableElectives = cbtMeta.subjects.filter((item) => item !== 'English')
  const expectedQuestionCount = cbtConfig.mode === 'full'
    ? 180
    : standardCountForSubject(cbtConfig.subject)

  useEffect(() => {
    api('/jamb/cbt/config')
      .then((res) => {
        const years = Array.isArray(res.years) && res.years.length ? res.years : DEFAULT_CBT_YEARS
        const subjects = Array.isArray(res.subjects) && res.subjects.length ? res.subjects : DEFAULT_CBT_SUBJECTS
        const electiveCandidates = subjects.filter((item) => item !== 'English')
        setCbtMeta({ years, subjects })
        setCbtConfig((prev) => ({
          ...prev,
          year: years.includes(prev.year) ? prev.year : years[0],
          subject: subjects.includes(prev.subject) ? prev.subject : 'English',
          electives: prev.electives.map((item, index) => {
            if (subjects.includes(item) && item !== 'English') return item
            return electiveCandidates[index] || 'Mathematics'
          }),
        }))
      })
      .catch(() => {
        setCbtMeta({ years: DEFAULT_CBT_YEARS, subjects: DEFAULT_CBT_SUBJECTS })
      })
  }, [])

  useEffect(() => {
    if (!isCbtRunning) return undefined
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          setIsCbtRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [isCbtRunning])

  const formattedTime = `${String(Math.floor(timeLeftSec / 60)).padStart(2, '0')}:${String(timeLeftSec % 60).padStart(2, '0')}`

  const setElectiveSubject = (slotIndex, nextSubject) => {
    setCbtConfig((prev) => {
      const next = [...prev.electives]
      next[slotIndex] = nextSubject
      const unique = []
      for (const item of next) {
        if (!item || item === 'English') continue
        if (!unique.includes(item)) unique.push(item)
      }
      for (const candidate of availableElectives) {
        if (unique.length >= 3) break
        if (!unique.includes(candidate)) unique.push(candidate)
      }
      return { ...prev, electives: unique.slice(0, 3) }
    })
  }

  const startCbt = async () => {
    const safeDuration = Math.min(180, Math.max(30, Number(cbtConfig.durationMin || 120)))
    const electives = cbtConfig.electives.filter((item) => item && item !== 'English').slice(0, 3)

    setMessage('Loading questions...')
    setCbtResult(null)
    setIsCbtRunning(false)
    setIsStartingCbt(true)

    try {
      const params = new URLSearchParams({
        mode: cbtConfig.mode,
        year: cbtConfig.year,
        subject: cbtConfig.subject,
      })
      if (cbtConfig.mode === 'full') params.set('electives', electives.join(','))
      const res = await api(`/jamb/cbt/questions?${params.toString()}`)
      const questions = Array.isArray(res.questions) ? res.questions : []
      if (!questions.length) throw new Error('No questions returned from API.')
      setCbtQuestions(questions)
      setCbtAnswers({})
      setCbtIndex(0)
      setTimeLeftSec(safeDuration * 60)
      setCbtConfig((prev) => ({ ...prev, durationMin: safeDuration }))
      setIsCbtRunning(true)
      if (res.warning || res.yearFallback) {
        setMessage([res.warning, res.yearFallback].filter(Boolean).join(' '))
      } else {
        setMessage(res.source === 'aloc'
          ? `Loaded ${questions.length} questions from ALOC (${cbtConfig.year}).`
          : 'Local sample question bank is active. Set ALOC_ACCESS_TOKEN to use licensed provider questions.')
      }
    } catch (err) {
      const fallbackQuestions = cbtConfig.mode === 'single'
        ? getLocalCbtQuestions(cbtConfig.subject, Math.min(expectedQuestionCount, 40))
        : []
      if (!fallbackQuestions.length) {
        setMessage(err.message)
        return
      }

      setCbtQuestions(fallbackQuestions)
      setCbtAnswers({})
      setCbtIndex(0)
      setTimeLeftSec(safeDuration * 60)
      setCbtConfig((prev) => ({ ...prev, durationMin: safeDuration }))
      setIsCbtRunning(true)
      setMessage('API is unreachable. Running CBT in offline mode with local questions.')
    } finally {
      setIsStartingCbt(false)
    }
  }

  const submitCbt = async () => {
    if (!cbtQuestions.length) return
    setMessage('')
    setIsCbtRunning(false)
    try {
      const answers = cbtQuestions.map((q) => ({
        questionId: q.id,
        baseQuestionId: q.baseQuestionId || q.id,
        selectedIndex: Number.isInteger(cbtAnswers[q.id]) ? cbtAnswers[q.id] : -1,
      }))
      const durationSec = (cbtConfig.durationMin * 60) - timeLeftSec
      const res = await api('/jamb/cbt/submit', {
        method: 'POST',
        body: JSON.stringify({
          mode: cbtConfig.mode,
          year: cbtConfig.year,
          subject: cbtConfig.mode === 'single' ? cbtConfig.subject : 'Mixed',
          subjects: cbtConfig.mode === 'full' ? ['English', ...cbtConfig.electives] : [cbtConfig.subject],
          answers,
          durationSec,
        }),
      })
      setCbtResult(res)
    } catch (err) {
      const localById = new Map((LOCAL_CBT_QUESTION_BANK[cbtConfig.subject] || []).map((item) => [item.id, item]))
      const review = cbtQuestions.map((question) => {
        const selectedIndex = Number.isInteger(cbtAnswers[question.id]) ? cbtAnswers[question.id] : -1
        const source = localById.get(question.baseQuestionId || question.id)
        if (!source) return null
        const isCorrect = selectedIndex === source.correctIndex
        return { isCorrect, selectedIndex, correctIndex: source.correctIndex }
      }).filter(Boolean)

      if (!review.length) {
        setMessage(err.message)
        return
      }

      const totalQuestions = review.length
      const correctAnswers = review.filter((item) => item.isCorrect).length
      const scorePercent = Number(((correctAnswers / totalQuestions) * 100).toFixed(1))
      setCbtResult({
        totalQuestions,
        correctAnswers,
        scorePercent,
        recommendation: scorePercent >= 70 ? 'Great work. Keep practicing mixed subjects.' : 'Focus on weak topics and retry this subject.',
      })
      setMessage('API is unreachable. Showing offline score only (result not saved).')
    }
  }

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">CBT Practice</span><h2>Dedicated CBT Practice Page</h2></div>
      <div className="card jamb-panel">
        <div className="jamb-form-grid">
          <select disabled={isCbtRunning || isStartingCbt} value={cbtConfig.mode} onChange={(e) => setCbtConfig((s) => ({ ...s, mode: e.target.value }))}>
            <option value="single">Single Subject</option>
            <option value="full">Full UTME (180 Questions)</option>
          </select>
          <select disabled={isCbtRunning || isStartingCbt} value={cbtConfig.year} onChange={(e) => setCbtConfig((s) => ({ ...s, year: e.target.value }))}>
            {cbtMeta.years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <select disabled={isCbtRunning || isStartingCbt} value={cbtConfig.subject} onChange={(e) => setCbtConfig((s) => ({ ...s, subject: e.target.value }))}>
            {cbtMeta.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
          <input disabled={isCbtRunning || isStartingCbt} type="number" min="30" max="180" value={cbtConfig.durationMin} onChange={(e) => setCbtConfig((s) => ({ ...s, durationMin: Number(e.target.value || 120) }))} placeholder="Duration (mins)" />
          <button className="primary-btn" type="button" disabled={isStartingCbt} onClick={startCbt}>
            {isStartingCbt ? 'Loading...' : (isCbtRunning ? 'Restart CBT' : 'Start CBT')}
          </button>
        </div>
        {cbtConfig.mode === 'full' && (
          <div className="jamb-form-grid">
            {[0, 1, 2].map((slot) => (
              <select
                key={`elective-${slot}`}
                disabled={isCbtRunning || isStartingCbt}
                value={cbtConfig.electives[slot] || availableElectives[slot] || 'Mathematics'}
                onChange={(e) => setElectiveSubject(slot, e.target.value)}
              >
                {availableElectives.map((subject) => <option key={`${slot}-${subject}`} value={subject}>{`Elective ${slot + 1}: ${subject}`}</option>)}
              </select>
            ))}
            <div className="cbt-standard-pill">Standard UTME: 60 English + 3 x 40 = 180</div>
          </div>
        )}
        {cbtConfig.mode === 'single' && (
          <p className="section-subtitle">Standard question count for {cbtConfig.subject}: {expectedQuestionCount}</p>
        )}
        {message && <p className="status-msg">{message}</p>}
        {isCbtRunning && (
          <div className="cbt-layout">
            <div className="cbt-main">
              <div className="cbt-runtime">
                <span className="pill green">Time Left: {formattedTime}</span>
                <span className="section-subtitle">Answered {answeredCount} / {cbtQuestions.length} ({cbtConfig.year})</span>
              </div>
              {currentQuestion && (
                <div className="cbt-question">
                  <p className="section-subtitle">Question {cbtIndex + 1} of {cbtQuestions.length}</p>
                  <h4>{currentQuestion.question}</h4>
                  <div className="quiz-options">
                    {currentQuestion.options.map((option, index) => (
                      <label key={option}>
                        <input type="radio" checked={cbtAnswers[currentQuestion.id] === index} onChange={() => setCbtAnswers((s) => ({ ...s, [currentQuestion.id]: index }))} />
                        {option}
                      </label>
                    ))}
                  </div>
                  <div className="jamb-actions">
                    <button className="ghost-btn" type="button" disabled={cbtIndex === 0} onClick={() => setCbtIndex((i) => i - 1)}>Previous</button>
                    <button className="ghost-btn" type="button" disabled={cbtIndex >= cbtQuestions.length - 1} onClick={() => setCbtIndex((i) => i + 1)}>Next</button>
                    <button className="primary-btn" type="button" onClick={submitCbt}>Submit CBT</button>
                  </div>
                </div>
              )}
            </div>

            <aside className="cbt-sidebar">
              <h4>Question Navigator</h4>
              <div className="cbt-nav-grid">
                {cbtQuestions.map((item, index) => {
                  const isActive = index === cbtIndex
                  const isAnswered = Number.isInteger(cbtAnswers[item.id])
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`cbt-nav-btn ${isActive ? 'active' : ''} ${isAnswered ? 'answered' : ''}`}
                      onClick={() => setCbtIndex(index)}
                    >
                      {index + 1}
                    </button>
                  )
                })}
              </div>
              <button className="primary-btn cbt-submit-full" type="button" onClick={submitCbt}>
                Finish Exam
              </button>
            </aside>
          </div>
        )}
        {!isCbtRunning && currentQuestion && (
          <div className="cbt-question">
            <h4>{currentQuestion.question}</h4>
            <div className="quiz-options">
              {currentQuestion.options.map((option, index) => (
                <label key={option}>
                  <input type="radio" checked={cbtAnswers[currentQuestion.id] === index} onChange={() => setCbtAnswers((s) => ({ ...s, [currentQuestion.id]: index }))} />
                  {option}
                </label>
              ))}
            </div>
            <div className="jamb-actions">
              <button className="ghost-btn" type="button" disabled={cbtIndex === 0} onClick={() => setCbtIndex((i) => i - 1)}>Previous</button>
              <button className="ghost-btn" type="button" disabled={cbtIndex >= cbtQuestions.length - 1} onClick={() => setCbtIndex((i) => i + 1)}>Next</button>
              <button className="primary-btn" type="button" onClick={submitCbt}>Submit CBT</button>
            </div>
          </div>
        )}
        {cbtResult && (
          <div className="cbt-result">
            <h4>Score: {cbtResult.scorePercent}% ({cbtResult.correctAnswers}/{cbtResult.totalQuestions})</h4>
            <p className="section-subtitle">{cbtResult.recommendation}</p>
          </div>
        )}
      </div>
      <JambCountdown />
    </section>
  )
}

function JambResultCheckerPage() {
  const [form, setForm] = useState({ registrationNumber: '', examYear: '2026' })
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')

  const submit = async () => {
    setMessage('')
    try {
      const res = await api('/jamb/result-checker', { method: 'POST', body: JSON.stringify(form) })
      setData(res)
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">Result Checker</span><h2>Check JAMB Result</h2></div>
      <div className="card jamb-panel">
        <div className="jamb-form-grid">
          <input placeholder="Registration Number" value={form.registrationNumber} onChange={(e) => setForm((s) => ({ ...s, registrationNumber: e.target.value }))} />
          <input placeholder="Exam Year" value={form.examYear} onChange={(e) => setForm((s) => ({ ...s, examYear: e.target.value }))} />
          <button className="primary-btn" type="button" onClick={submit}>Check Result</button>
        </div>
        {message && <p className="status-msg">{message}</p>}
        {data && <p className="section-subtitle">Score: {data.score} | Status: {data.status}</p>}
      </div>
      <JambCountdown />
    </section>
  )
}

function JambAdmissionStatusPage() {
  const [form, setForm] = useState({ registrationNumber: '', institution: '', course: '' })
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')

  const submit = async () => {
    setMessage('')
    try {
      const res = await api('/jamb/admission-status', { method: 'POST', body: JSON.stringify(form) })
      setData(res)
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">Admission Status</span><h2>Check Admission Status</h2></div>
      <div className="card jamb-panel">
        <div className="jamb-form-grid">
          <input placeholder="Registration Number" value={form.registrationNumber} onChange={(e) => setForm((s) => ({ ...s, registrationNumber: e.target.value }))} />
          <input placeholder="Institution" value={form.institution} onChange={(e) => setForm((s) => ({ ...s, institution: e.target.value }))} />
          <input placeholder="Course (optional)" value={form.course} onChange={(e) => setForm((s) => ({ ...s, course: e.target.value }))} />
          <button className="primary-btn" type="button" onClick={submit}>Check Status</button>
        </div>
        {message && <p className="status-msg">{message}</p>}
        {data && <p className="section-subtitle">{data.status}: {data.message}</p>}
      </div>
      <JambCountdown />
    </section>
  )
}

function JambSubjectCombinationPage() {
  const [courses, setCourses] = useState([])
  const [selectedCourse, setSelectedCourse] = useState('')
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    api('/jamb/subject-combination').then((res) => setCourses(res.courses || [])).catch(() => setCourses([]))
  }, [])

  const fetchCombination = async () => {
    if (!selectedCourse) return
    setMessage('')
    try {
      const res = await api(`/jamb/subject-combination?course=${encodeURIComponent(selectedCourse)}`)
      setData(res)
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">Subject Combination</span><h2>Find Correct Subjects</h2></div>
      <div className="card jamb-panel">
        <div className="jamb-form-grid">
          <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
            <option value="">Select Course</option>
            {courses.map((course) => <option key={course} value={course}>{course}</option>)}
          </select>
          <button className="primary-btn" type="button" onClick={fetchCombination}>Load Combination</button>
        </div>
        {message && <p className="status-msg">{message}</p>}
        {data?.subjects && <ul className="jamb-list">{data.subjects.map((subject) => <li key={subject}>{subject}</li>)}</ul>}
      </div>
      <JambCountdown />
    </section>
  )
}

function JambSyllabusPage() {
  const [subjects, setSubjects] = useState([])
  const [selectedSubject, setSelectedSubject] = useState('')
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    api('/jamb/syllabus').then((res) => setSubjects(res.subjects || [])).catch(() => setSubjects([]))
  }, [])

  const fetchSyllabus = async () => {
    if (!selectedSubject) return
    setMessage('')
    try {
      const res = await api(`/jamb/syllabus?subject=${encodeURIComponent(selectedSubject)}`)
      setData(res)
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">Syllabus</span><h2>Official JAMB Syllabus</h2></div>
      <div className="card jamb-panel">
        <div className="jamb-form-grid">
          <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
            <option value="">Select Subject</option>
            {subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
          <button className="primary-btn" type="button" onClick={fetchSyllabus}>View Topics</button>
        </div>
        {message && <p className="status-msg">{message}</p>}
        {data?.topics && <ul className="jamb-list">{data.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>}
      </div>
      <JambCountdown />
    </section>
  )
}

function JambAnalyticsPage() {
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')

  const fetchAnalytics = async () => {
    setMessage('')
    try {
      const res = await api('/jamb/analytics')
      setData(res)
    } catch (err) {
      setMessage(err.message)
    }
  }

  useEffect(() => {
    api('/jamb/analytics')
      .then((res) => {
        setData(res)
        setMessage('')
      })
      .catch((err) => setMessage(err.message))
  }, [])

  return (
    <section className="section jamb">
      <div className="jamb-header"><span className="pill">Analytics</span><h2>Performance Analytics</h2></div>
      <div className="card jamb-panel">
        <button className="primary-btn" type="button" onClick={fetchAnalytics}>Refresh Analytics</button>
        {message && <p className="status-msg">{message}</p>}
        {data && (
          <>
            <p className="section-subtitle">Attempts: {data.summary.totalAttempts} | Avg: {data.summary.averageScore}% | Best: {data.summary.bestScore}%</p>
            <div className="manage-list">
              {(data.recent || []).slice(0, 12).map((item) => (
                <div className="manage-item" key={item.id}>
                  <strong>{item.subject}</strong>
                  <span>{item.scorePercent}% ({item.correctAnswers}/{item.totalQuestions})</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <JambCountdown />
    </section>
  )
}

function AuthPage({ mode, onAuthSuccess }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const presetEmail = mode === 'login' ? (params.get('email') || '') : ''
  const registered = mode === 'login' && params.get('registered') === '1'
  const [form, setForm] = useState({ fullName: '', email: presetEmail, password: '' })
  const [message, setMessage] = useState('')
  const isSignup = mode === 'signup'

  const submit = async (event) => {
    event.preventDefault()
    setMessage('')
    try {
      const endpoint = isSignup ? '/auth/signup' : '/auth/login'
      const payload = isSignup ? form : { email: form.email, password: form.password }
      const res = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) })
      if (isSignup) {
        navigate('/signup-success', { state: { email: form.email.trim().toLowerCase() } })
        return
      }
      localStorage.setItem(TOKEN_KEY, res.token)
      onAuthSuccess(res.user)
      navigate('/profile')
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <section className="section">
      <div className="card auth-card">
        <h3>{isSignup ? 'Create Account' : 'Login'}</h3>
        {registered && <p className="status-msg">Registration successful. Please login to continue.</p>}
        <form className="auth-form" onSubmit={submit}>
          {isSignup && <input placeholder="Full name" value={form.fullName} onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))} />}
          <input type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} />
          <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))} />
          <button className="primary-btn" type="submit">{isSignup ? 'Sign Up' : 'Login'}</button>
        </form>
        {message && <p className="status-msg">{message}</p>}
      </div>
    </section>
  )
}

function SignupSuccessPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const email = location.state?.email || ''

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ registered: '1' })
      if (email) params.set('email', email)
      navigate(`/login?${params.toString()}`, { replace: true })
    }, 2000)
    return () => clearTimeout(timer)
  }, [email, navigate])

  return (
    <section className="section">
      <div className="card auth-card success-card">
        <h3>Registration Successful</h3>
        <p className="section-subtitle">Your account has been created successfully.</p>
        {email && <p className="section-subtitle">Email: {email}</p>}
        <div className="hero-actions">
          <Link className="primary-btn" to={`/login?registered=1${email ? `&email=${encodeURIComponent(email)}` : ''}`}>Continue to Login</Link>
          <Link className="ghost-btn" to="/">Go Home</Link>
        </div>
      </div>
    </section>
  )
}

function ProfilePage({ user }) {
  if (!user) return <Navigate to="/login" replace />

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

  return (
    <section className="section">
      <div className="card profile-card">
        <div className="profile-header">
          <span className="profile-avatar">{initials || 'U'}</span>
          <div>
            <h3>{user.fullName}</h3>
            <p className="section-subtitle">{user.email}</p>
          </div>
        </div>
        <div className="profile-grid">
          <div className="profile-item">
            <span>Full Name</span>
            <strong>{user.fullName}</strong>
          </div>
          <div className="profile-item">
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>
          <div className="profile-item">
            <span>Member Since</span>
            <strong>{new Date(user.createdAt).toLocaleDateString()}</strong>
          </div>
          <div className="profile-item">
            <span>Status</span>
            <strong>Active</strong>
          </div>
        </div>
        <div className="hero-actions">
          <Link className="primary-btn" to="/dashboard">Open Dashboard</Link>
          <Link className="ghost-btn" to="/">Back Home</Link>
        </div>
      </div>
    </section>
  )
}

function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [news, setNews] = useState([])
  const [institutions, setInstitutions] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [newsForm, setNewsForm] = useState({
    title: '',
    desc: '',
    tag: '',
    category: 'All',
    meta: '',
    url: '',
    imageUrl: '',
    content: '',
  })
  const [institutionForm, setInstitutionForm] = useState({
    name: '',
    location: '',
    type: 'Private',
    cutoff: 'N/A',
    courses: 'N/A',
  })

  const loadDashboard = async () => {
    try {
      const [statsRes, newsRes, instRes] = await Promise.all([
        api('/dashboard/stats'),
        api('/news?source=local&page=1&limit=20'),
        api('/institutions?source=local&page=1&limit=20'),
      ])
      setStats(statsRes.stats)
      setNews(newsRes.data || [])
      setInstitutions(instRes.data || [])
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboard()
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const createNews = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')
    try {
      await api('/news', { method: 'POST', body: JSON.stringify(newsForm) })
      setNewsForm({ title: '', desc: '', tag: '', category: 'All', meta: '', url: '', imageUrl: '', content: '' })
      setMessage('News created.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  const updateNews = async (item) => {
    setMessage('')
    setError('')
    try {
      await api(`/news/${item.id}`, { method: 'PATCH', body: JSON.stringify(item) })
      setMessage('News updated.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteNews = async (id) => {
    setMessage('')
    setError('')
    try {
      await api(`/news/${id}`, { method: 'DELETE' })
      setMessage('News deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  const createInstitution = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')
    try {
      await api('/institutions', { method: 'POST', body: JSON.stringify(institutionForm) })
      setInstitutionForm({ name: '', location: '', type: 'Private', cutoff: 'N/A', courses: 'N/A' })
      setMessage('Institution created.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  const updateInstitution = async (item) => {
    setMessage('')
    setError('')
    try {
      await api(`/institutions/${item.id}`, { method: 'PATCH', body: JSON.stringify(item) })
      setMessage('Institution updated.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteInstitution = async (id) => {
    setMessage('')
    setError('')
    try {
      await api(`/institutions/${id}`, { method: 'DELETE' })
      setMessage('Institution deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="section dashboard">
      <div className="section-header">
        <div>
          <span className="section-title">Dashboard</span>
          <p className="section-subtitle">Manage local news and institutions (full-stack CRUD).</p>
        </div>
      </div>

      {message && <div className="card status-msg">{message}</div>}
      {error && <div className="card status-msg">{error}</div>}

      <div className="dashboard-stats">
        <div className="card"><h4>Users</h4><p>{stats?.users ?? 0}</p></div>
        <div className="card"><h4>News</h4><p>{stats?.news ?? 0}</p></div>
        <div className="card"><h4>Institutions</h4><p>{stats?.institutions ?? 0}</p></div>
        <div className="card"><h4>Subscribers</h4><p>{stats?.newsletterSubscribers ?? 0}</p></div>
      </div>

      <div className="dashboard-layout">
        <div className="card">
          <h4>Create News</h4>
          <form className="auth-form" onSubmit={createNews}>
            <input placeholder="Title" value={newsForm.title} onChange={(e) => setNewsForm((s) => ({ ...s, title: e.target.value }))} />
            <input placeholder="Tag" value={newsForm.tag} onChange={(e) => setNewsForm((s) => ({ ...s, tag: e.target.value }))} />
            <select value={newsForm.category} onChange={(e) => setNewsForm((s) => ({ ...s, category: e.target.value }))}>
              <option value="All">All</option>
              <option value="Admissions">Admissions</option>
              <option value="JAMB">JAMB</option>
            </select>
            <input placeholder="Meta (optional)" value={newsForm.meta} onChange={(e) => setNewsForm((s) => ({ ...s, meta: e.target.value }))} />
            <input placeholder="Article URL (optional)" value={newsForm.url} onChange={(e) => setNewsForm((s) => ({ ...s, url: e.target.value }))} />
            <input placeholder="Image URL (optional)" value={newsForm.imageUrl} onChange={(e) => setNewsForm((s) => ({ ...s, imageUrl: e.target.value }))} />
            <textarea placeholder="Description" value={newsForm.desc} onChange={(e) => setNewsForm((s) => ({ ...s, desc: e.target.value }))} />
            <textarea placeholder="Full content (optional)" value={newsForm.content} onChange={(e) => setNewsForm((s) => ({ ...s, content: e.target.value }))} />
            <button className="primary-btn" type="submit">Create News</button>
          </form>
        </div>

        <div className="card">
          <h4>Create Institution</h4>
          <form className="auth-form" onSubmit={createInstitution}>
            <input placeholder="Name" value={institutionForm.name} onChange={(e) => setInstitutionForm((s) => ({ ...s, name: e.target.value }))} />
            <input placeholder="Location" value={institutionForm.location} onChange={(e) => setInstitutionForm((s) => ({ ...s, location: e.target.value }))} />
            <select value={institutionForm.type} onChange={(e) => setInstitutionForm((s) => ({ ...s, type: e.target.value }))}>
              <option value="Federal">Federal</option>
              <option value="State">State</option>
              <option value="Private">Private</option>
            </select>
            <input placeholder="Cutoff (e.g. 180)" value={institutionForm.cutoff} onChange={(e) => setInstitutionForm((s) => ({ ...s, cutoff: e.target.value }))} />
            <input placeholder="Courses (e.g. 65)" value={institutionForm.courses} onChange={(e) => setInstitutionForm((s) => ({ ...s, courses: e.target.value }))} />
            <button className="primary-btn" type="submit">Create Institution</button>
          </form>
        </div>
      </div>

      <div className="dashboard-layout">
        <div className="card">
          <h4>Manage News</h4>
          <div className="manage-list">
            {news.map((item) => (
              <div className="manage-item" key={item.id}>
                <input value={item.title} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, title: e.target.value } : row)))} />
                <input value={item.tag} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, tag: e.target.value } : row)))} />
                <select value={item.category} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, category: e.target.value } : row)))}>
                  <option value="All">All</option>
                  <option value="Admissions">Admissions</option>
                  <option value="JAMB">JAMB</option>
                </select>
                <input value={item.meta || ''} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, meta: e.target.value } : row)))} />
                <input value={item.url || ''} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, url: e.target.value } : row)))} />
                <input value={item.imageUrl || ''} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, imageUrl: e.target.value } : row)))} />
                <textarea value={item.desc} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, desc: e.target.value } : row)))} />
                <textarea value={item.content || ''} onChange={(e) => setNews((prev) => prev.map((row) => (row.id === item.id ? { ...row, content: e.target.value } : row)))} />
                <div className="manage-actions">
                  <button className="ghost-btn" type="button" onClick={() => updateNews(item)}>Save</button>
                  <button className="outline-btn" type="button" onClick={() => deleteNews(item.id)}>Delete</button>
                </div>
              </div>
            ))}
            {news.length === 0 && <p className="section-subtitle">No local news items.</p>}
          </div>
        </div>

        <div className="card">
          <h4>Manage Institutions</h4>
          <div className="manage-list">
            {institutions.map((item) => (
              <div className="manage-item" key={item.id}>
                <input value={item.name} onChange={(e) => setInstitutions((prev) => prev.map((row) => (row.id === item.id ? { ...row, name: e.target.value } : row)))} />
                <input value={item.location} onChange={(e) => setInstitutions((prev) => prev.map((row) => (row.id === item.id ? { ...row, location: e.target.value } : row)))} />
                <select value={item.type} onChange={(e) => setInstitutions((prev) => prev.map((row) => (row.id === item.id ? { ...row, type: e.target.value } : row)))}>
                  <option value="Federal">Federal</option>
                  <option value="State">State</option>
                  <option value="Private">Private</option>
                </select>
                <input value={item.cutoff} onChange={(e) => setInstitutions((prev) => prev.map((row) => (row.id === item.id ? { ...row, cutoff: e.target.value } : row)))} />
                <input value={item.courses} onChange={(e) => setInstitutions((prev) => prev.map((row) => (row.id === item.id ? { ...row, courses: e.target.value } : row)))} />
                <div className="manage-actions">
                  <button className="ghost-btn" type="button" onClick={() => updateInstitution(item)}>Save</button>
                  <button className="outline-btn" type="button" onClick={() => deleteInstitution(item.id)}>Delete</button>
                </div>
              </div>
            ))}
            {institutions.length === 0 && <p className="section-subtitle">No local institutions.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}

function ProtectedRoute({ user, children }) {
  if (!user) {
    return (
      <section className="section">
        <div className="card empty-state">
          <h3>Login required</h3>
          <p className="section-subtitle">You must login to use the dashboard.</p>
          <Link className="primary-btn" to="/login">Go to Login</Link>
        </div>
      </section>
    )
  }

  return children
}

function Footer() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const subscribe = async () => {
    try {
      const res = await api('/newsletter/subscribe', { method: 'POST', body: JSON.stringify({ email }) })
      setMessage(res.message)
      setEmail('')
    } catch (err) {
      setMessage(err.message)
    }
  }

  return (
    <>
      <footer className="footer">
        <div className="footer-brand">
          <Link className="logo" to="/"><span className="logo-icon">S</span><span>StudyNg</span></Link>
          <p>Nigeria&apos;s No. 1 educational resource website for news, admissions, scholarships, and past questions.</p>
        </div>
        <div className="footer-links">
          <h5>Quick Links</h5>
          <Link className="link-btn" to="/">About Us</Link>
          <Link className="link-btn" to="/news">News</Link>
          <Link className="link-btn" to="/classroom">Classroom</Link>
        </div>
        <div className="footer-links">
          <h5>Resources</h5>
          <Link className="link-btn" to="/institutions">School Finder</Link>
          <Link className="link-btn" to="/jamb-tools">CBT Practice</Link>
        </div>
        <div className="footer-newsletter">
          <h5>Newsletter</h5>
          <div className="newsletter">
            <input type="email" placeholder="Your email address" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="primary-btn" type="button" onClick={subscribe}>Subscribe</button>
          </div>
          {message && <p className="status-msg">{message}</p>}
        </div>
      </footer>
      <div className="footer-bottom">© 2026 StudyNg. All rights reserved.</div>
    </>
  )
}

function NotFoundPage() {
  return <section className="section"><div className="card empty-state"><h3>Page not found</h3><Link className="primary-btn" to="/">Go Home</Link></div></section>
}

function AppInner() {
  const [user, setUser] = useState(null)
  const location = useLocation()

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    api('/auth/me').then((res) => setUser(res.user)).catch(() => localStorage.removeItem(TOKEN_KEY))
  }, [])

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <div className="page">
      <Topbar user={user} onLogout={logout} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/news" element={<NewsPage key={location.search} />} />
        <Route path="/classroom" element={<ClassroomPage />} />
        <Route path="/institutions" element={<InstitutionsPage />} />
        <Route path="/jamb-tools" element={<JambToolsPage />} />
        <Route path="/jamb-tools/cbt-practice" element={<JambCbtPracticePage />} />
        <Route path="/jamb-tools/result-checker" element={<JambResultCheckerPage />} />
        <Route path="/jamb-tools/admission-status" element={<JambAdmissionStatusPage />} />
        <Route path="/jamb-tools/subject-combination" element={<JambSubjectCombinationPage />} />
        <Route path="/jamb-tools/syllabus" element={<JambSyllabusPage />} />
        <Route path="/jamb-tools/analytics" element={<JambAnalyticsPage />} />
        <Route path="/profile" element={<ProtectedRoute user={user}><ProfilePage user={user} /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute user={user}><DashboardPage /></ProtectedRoute>} />
        <Route path="/login" element={<AuthPage mode="login" onAuthSuccess={setUser} />} />
        <Route path="/signup" element={<AuthPage mode="signup" onAuthSuccess={setUser} />} />
        <Route path="/signup-success" element={<SignupSuccessPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Footer />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppInner />
    </BrowserRouter>
  )
}

export default App


