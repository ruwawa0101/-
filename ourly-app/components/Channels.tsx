import { igUrl, ytUrl } from '@/lib/channel'

/** 프로필에 붙는 인스타그램, 유튜브 버튼 */
export const Channels = ({ ig, yt }: { ig: string; yt: string }) => ig || yt ? <div className="row chan">
  {ig && <a className="btn" href={igUrl(ig)} target="_blank" rel="noopener noreferrer">인스타그램 @{ig}</a>}
  {yt && <a className="btn" href={ytUrl(yt)} target="_blank" rel="noopener noreferrer">유튜브 {yt[0] === '@' ? yt : '채널'}</a>}</div> : null
