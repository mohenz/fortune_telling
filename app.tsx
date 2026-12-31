import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { calculateSaju, hasLeapMonth } from './calendar.js'
import { getFortune } from './fortune.js'
import { renderShare } from './share.js'
import sheep from './sheep.webp'
import './style.css'
import './share.css'

type Birth = {
  calendar: 'solar' | 'lunar'
  year: number
  month: number
  day: number
  hour: number | null
  minute: number | null
  leap: boolean
  term?: string
  dst?: string
}
type Choice = { type: 'term' | 'dst'; label: string; options: { value: string; label: string }[] }
type Pillar = { name: string; stem: number; branch: number }
type Saju = {
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour: Pillar | null }
  elements: Record<"목" | "화" | "토" | "금" | "수", number>
}
type Fortune = {
  headline: string
  summary: string
  caution: string
  areas: { title: string; text: string }[]
  months: { title: string; text: string; scene: string; action: string; startsAt: string }[]
}
type Result = { saju: Saju; fortune: Fortune }

function BirthForm({ onResult }: { onResult: (result: Result) => void }) {
  const [calendar, setCalendar] = useState<Birth['calendar']>('solar')
  const [date, setDate] = useState('')
  const [leap, setLeap] = useState(false)
  const [known, setKnown] = useState(false)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState<{ birth: Birth; choice: Choice }>()
  const dateInput = useRef<HTMLInputElement>(null)
  const questionTitle = useRef<HTMLHeadingElement>(null)
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(4, 6))
  const day = Number(date.slice(6))
  const showLeap = calendar === 'lunar' && date.length >= 6 && hasLeapMonth(year, month)

  useEffect(() => { if (question) questionTitle.current?.focus() }, [question])

  function check(birth: Birth) {
    try {
      const result: Saju | { choice: Choice } = calculateSaju(birth)
      if ('choice' in result) {
        setQuestion({ birth, choice: result.choice })
        return
      }
      onResult({ saju: result, fortune: getFortune(result) })
    } catch (problem) {
      setQuestion(undefined)
      setError(problem instanceof Error ? problem.message : '날짜를 다시 확인해 주세요. 예: 19900515')
      dateInput.current?.focus()
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (date.length !== 8 || month < 1 || month > 12 || day < 1 || day > 31) {
      setError('날짜를 다시 확인해 주세요. 예: 19900515')
      dateInput.current?.focus()
      return
    }
    const data = new FormData(event.currentTarget)
    const hour = known ? Number(data.get('hour')) % 12 + (data.get('period') === 'pm' ? 12 : 0) : null
    const minute = known ? Number(data.get('minute')) : null
    check({ calendar, leap: showLeap && leap, year, month, day, hour, minute })
  }

  function edit() {
    setQuestion(undefined)
    setError('')
  }

  return <>
    <figure className="hero"><img src={sheep} alt="따뜻한 등불을 든 붉은 양" fetchPriority="high" /></figure>
    <form onSubmit={submit} autoComplete="off" className="birth-form">
      <fieldset>
        <legend>달력 종류</legend>
        <div className="pair">
          <button type="button" aria-pressed={calendar === 'solar'} onClick={() => { setCalendar('solar'); setLeap(false); edit() }}>양력</button>
          <button type="button" aria-pressed={calendar === 'lunar'} onClick={() => { setCalendar('lunar'); setLeap(false); edit() }}>음력</button>
        </div>
        {showLeap && <label className="checkbox"><input type="checkbox" checked={leap} onChange={event => { setLeap(event.target.checked); edit() }} /> 윤달입니다</label>}
      </fieldset>
      <div>
        <label htmlFor="birth-date">태어난 날</label>
        <input ref={dateInput} id="birth-date" className="birth-date" inputMode="numeric" maxLength={8} placeholder="예: 19900515" value={date} aria-describedby="date-feedback" aria-invalid={Boolean(error)} onChange={event => { setDate(event.target.value.replace(/[^0-9]/g, '')); setLeap(false); edit() }} />
        <div id="date-feedback" aria-live="polite" className={error ? 'error feedback' : 'feedback'}>
          {error || (date.length === 8 && month >= 1 && month <= 12 && day >= 1 && day <= 31 ? year + '년 ' + month + '월 ' + day + '일' : '연도, 월, 일을 숫자 8자리로 넣어 주세요.')}
        </div>
      </div>
      <fieldset onChange={edit}>
        <legend>태어난 시각</legend>
        <div className="pair">
          <button type="button" aria-pressed={!known} onClick={() => { setKnown(false); edit() }}>몰라요</button>
          <button type="button" aria-pressed={known} onClick={() => { setKnown(true); edit() }}>시각 입력</button>
        </div>
        {known && <div className="clock">
          <label>오전·오후<select name="period"><option value="am">오전</option><option value="pm">오후</option></select></label>
          <label>시<select name="hour">{Array.from({ length: 12 }, (_, i) => i + 1).map(n => <option key={n}>{n}</option>)}</select></label>
          <label>분<select name="minute">{Array.from({ length: 60 }, (_, n) => <option key={n} value={n}>{String(n).padStart(2, '0')}</option>)}</select></label>
        </div>}
      </fieldset>
      {question ? <div className="question">
        <h2 tabIndex={-1} ref={questionTitle}>{question.choice.label}</h2>
        {question.choice.options.map(option => <button key={option.value} type="button" onClick={() => check({ ...question.birth, [question.choice.type]: option.value })}>{option.label}</button>)}
      </div> : <button type="submit" className="primary">운세 보기 <span aria-hidden="true">→</span></button>}
    </form>
    <footer>생일은 저장하지 않아요.</footer>
  </>
}

function ResultScreen({ result, onShare, onReset }: { result: Result; onShare: () => void; onReset: () => void }) {
  const { fortune, saju } = result
  const openMonth = fortune.months.reduce((active, month, index) => Date.parse(month.startsAt) <= Date.now() ? index : active, 0)
  const elements = Object.entries(saju.elements)
  const total = elements.reduce((sum, [, count]) => sum + count, 0)
  return <div className="result">
    <section className="result-hero">
      <img src={sheep} alt="" />
      <div><p>올해의 한마디</p><h1 tabIndex={-1}>{fortune.headline}</h1></div>
    </section>
    <section className="paper">
      <h2>2027년 올해 운세</h2>
      <p>{fortune.summary}</p>
      <aside><h3>살펴볼 점</h3><p>{fortune.caution}</p></aside>
    </section>
    <section className="paper">
      <h2>영역별 운세</h2>
      <div className="area-grid">{fortune.areas.map(area => <article key={area.title}><h3>{area.title}</h3><p>{area.text}</p></article>)}</div>
    </section>
    <section className="paper">
      <h2>월별 운세</h2>
      <p className="month-note">정미년은 2027년 2월 입춘부터 시작해요. 2027년 1월은 병오년에 해당해 여기에는 표시하지 않아요.</p>
      <div className="months">{fortune.months.map((month, index) => <details key={month.startsAt} open={index === openMonth}>
        <summary>{month.title}</summary>
        <p>{month.text}</p>
        <p>{month.scene}</p>
        <p><strong>이달에 해볼 일</strong> {month.action}</p>
      </details>)}</div>
    </section>
    <details className="paper saju">
      <summary>사주 자세히 보기</summary>
      <h3>사주 네 기둥</h3>
      <dl className="pillars">{(['year', 'month', 'day', 'hour'] as const).map((key, i) => <div key={key}><dt>{['연주', '월주', '일주', '시주'][i]}</dt><dd>{saju.pillars[key]?.name ?? '모름'}</dd></div>)}</dl>
      <h3>오행 분포</h3>
      <ul className="elements">{elements.map(([label, count]) => <li key={label}><strong>{label}</strong><span className="meter" aria-hidden="true"><span data-element={label} style={{ width: (100 * count / total) + '%' }} /></span><span>{count}개</span></li>)}</ul>
    </details>
    <footer>재미로 보는 운세예요. 중요한 결정의 근거로 쓰지 마세요.</footer>
    <div className="action-bar"><button className="secondary" onClick={onReset}>다른 생일로 보기</button><button className="primary" onClick={onShare}>보내기</button></div>
  </div>
}

function ShareScreen({ result, onBack }: { result: Result; onBack: () => void }) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (container.current) return renderShare(container.current, { ...result, onBack })
  }, [result, onBack])
  return <div ref={container} />
}

function App() {
  const [large, setLarge] = useState(false)
  const [result, setResult] = useState<Result>()
  const [sharing, setSharing] = useState(false)
  const closeShare = useCallback(() => setSharing(false), [])
  const screen = sharing ? 'share' : result ? 'result' : 'birth'
  const main = useRef<HTMLElement>(null)
  useEffect(() => { document.documentElement.classList.toggle('large', large) }, [large])
  useEffect(() => {
    window.scrollTo(0, 0)
    main.current?.focus()
  }, [screen])

  return <div className={'page ' + screen + '-page'}>
    <header className="top">
      <div><p>2027 정미년 무료 운세</p>{screen === 'birth' && <h1>등불을 든 붉은 양</h1>}</div>
      <button className="font-toggle" type="button" aria-pressed={large} onClick={() => setLarge(!large)}>{large ? '글자 기본' : '글자 크게'}</button>
    </header>
    <main tabIndex={-1} ref={main}>
      {result ? sharing ? <ShareScreen result={result} onBack={closeShare} /> :
        <ResultScreen result={result} onShare={() => setSharing(true)} onReset={() => setResult(undefined)} /> :
        <BirthForm onResult={setResult} />}
    </main>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)


