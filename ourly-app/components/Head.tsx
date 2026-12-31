import { MeLink } from './MeLink'

/** 아래 메뉴로 여는 화면의 제목. 오른쪽에 마이로 가는 내 사진이 있다. */
export const Head = ({ title }: { title: string }) => <div className="row sp" style={{ flexWrap: 'nowrap' }}><h1>{title}</h1><MeLink /></div>
