import Link from 'next/link'

export const Top = ({ title, back = '/' }: { title: string; back?: string }) => (
  <div className="row" style={{ flexWrap: 'nowrap' }}><Link className="btn back" href={back} aria-label="뒤로"><span aria-hidden="true">‹</span></Link><h1>{title}</h1></div>
)
