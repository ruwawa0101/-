/** 앱 전체 색. 이 휴대폰에만 적용된다. [열쇠, 이름, 바탕, 버튼] 색 값은 globals.css의 data-skin에 있다. */
export const SIMPLE = [['white', '화이트', '#ffffff', '#c12e5a'], ['mono', '모노', '#f7f7f8', '#35323a'], ['cream', '크림', '#fbf7f0', '#85573a'], ['mist', '안개', '#f4f7fa', '#48658a']] as const
export const VARIED = [['', '기본', 'linear-gradient(135deg,#ffd8df,#fff0cf 55%,#dfe8fb)', '#cf3d68'], ['lavender', '라벤더', 'linear-gradient(135deg,#ead9ff,#f9ecff 55%,#dfe3ff)', '#7650b8'], ['mint', '민트', 'linear-gradient(135deg,#c9f0e2,#eefbf0 55%,#d9edff)', '#1b7560'], ['sky', '하늘', 'linear-gradient(135deg,#cbe5ff,#eef7ff 55%,#e4e0ff)', '#2867ab'], ['honey', '꿀', 'linear-gradient(135deg,#ffe6a8,#fff7dd 55%,#ffe2cf)', '#8f5b07'], ['coral', '노을', 'linear-gradient(135deg,#ffcdb8,#fff0dc 55%,#ffd9e4)', '#b13e26'], ['forest', '숲', 'linear-gradient(135deg,#d3e8bd,#f5f8e4 55%,#dcefe2)', '#4a7028'], ['berry', '포도', 'linear-gradient(135deg,#f3c6e4,#fdeaf6 55%,#e0d4ff)', '#962f79']] as const
/** 컨셉 테마. [열쇠, 이름, 미리보기 바탕, 카드 색, 글씨 색, 카드 모양, 글씨체] */
export const CONCEPT = [
  ['diary', '다이어리', 'linear-gradient(90deg,transparent 9px,#f2a9a0 9px 10px,transparent 10px),repeating-linear-gradient(#fffdf4 0 13px,#cfe0ee 13px 14px)', '#ffe9a3', '#43403a', 'rotate:-3deg', '"Single Day"'],
  ['pixel', '픽셀 게임', 'conic-gradient(#c5e6d9 25%,#dff3ec 0 50%,#c5e6d9 0 75%,#dff3ec 0) 0 0/20px 20px', '#fffef6', '#25304a', 'border:2px solid #25304a;box-shadow:3px 3px 0 #25304a', '"OurlyPixel"'],
  ['magazine', '매거진', '#faf9f6', '#1d1b1a', '#faf9f6', '', '"Gowun Batang"'],
  ['film', '필름', 'repeating-linear-gradient(90deg,transparent 0 6px,#e9dfcf 6px 13px,transparent 13px 18px) 0 6px/auto 6px repeat-x,repeating-linear-gradient(90deg,transparent 0 6px,#e9dfcf 6px 13px,transparent 13px 18px) 0 calc(100% - 6px)/auto 6px repeat-x,#14110f', '#f3b64a', '#2c1c00', 'border-radius:3px', '"Do Hyeon"'],
  ['night', '밤하늘', 'radial-gradient(circle 9px at 82% 18px,#ffe7ab 95%,transparent),radial-gradient(circle at 20% 20%,#fff 1px,transparent 2px),radial-gradient(circle at 48% 14%,#fff 1px,transparent 2px),radial-gradient(circle at 12% 74%,#fff 1px,transparent 2px),radial-gradient(circle at 88% 78%,#fff 1px,transparent 2px),linear-gradient(#0d1130,#5a3f7d)', '#ffd98a', '#32220a', 'border-radius:99px', '"Sunflower"'],
  ['picnic', '피크닉', 'linear-gradient(90deg,#ef8d8266 50%,transparent 0) 0 0/22px 22px,linear-gradient(#ef8d8266 50%,transparent 0) 0 0/22px 22px,#fff9ee', '#fffdf6', '#b5332b', 'border-radius:10px;border:1.5px dashed #d98b7a', '"Yeon Sung"'],
] as const
/** 컨셉 테마가 쓰는 글씨체. 고른 사람만 내려받는다. 픽셀 글씨는 앱 안에 있다. */
export const FONTS: Record<string, string> = { diary: 'Single+Day&family=Gaegu:wght@700', magazine: 'Gowun+Batang:wght@400;700', film: 'Do+Hyeon', night: 'Sunflower:wght@500&family=Gowun+Dodum', picnic: 'Yeon+Sung' }
export const fontUrl = (names: string[]) => 'https://fonts.googleapis.com/css2?' + names.map(n => `family=${n}&`).join('') + 'display=swap'
/** 글씨 크기. 이 휴대폰에만 적용된다. */
export const TEXT = [['', '보통'], ['big', '크게'], ['huge', '아주 크게']] as const
