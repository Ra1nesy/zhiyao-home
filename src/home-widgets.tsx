import type { ReactNode } from 'react'
import { Glass } from './appearance-ui'
import { dayKey } from './journal'

export function HomeWidgets({ now, nickname, mascot, showGreeting }: {
  now: Date; nickname: string; mascot?: ReactNode; showGreeting: boolean
}) {
  const day = dayKey(now)
  const hour = now.getHours()
  const greeting = hour < 5 || hour >= 20 ? '夜深了' : hour < 11 ? '早上好' : hour < 16 ? '午安' : '傍晚好'
  const dateLabel = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }) + ' · ' + now.toLocaleDateString('zh-CN', { weekday: 'long' })
  const showCard = showGreeting || Boolean(mascot)
  return <div className="home-widgets">
    <div className="home-topline">
      <time dateTime={day}>{dateLabel}</time>
    </div>
    {showCard && <Glass as="section" className="home-card">
      <div className="home-welcome">
        {showGreeting ? <div className="widget-greeting">
          <h1>{greeting}，{nickname}。</h1>
          <p>{hour < 11 ? '新的一天开始啦。' : '今天也辛苦啦。'}</p>
        </div> : <span/>}
        {mascot}
      </div>
    </Glass>}
  </div>
}
