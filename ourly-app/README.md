# Ourly

둘만의 기록을 쌓고 데이트 코스를 짜는 앱이에요. 이 버전에는 로그인, 내 정보와 캐릭터, 커플 초대, 디데이, 기념일, 대표자 변경, 연결 끊기, 회원 탈퇴, 지도와 장소, 코스, 버킷리스트, 캘린더, 데이트 뽑기, 스탬프, 통계가 들어 있어요. 연결하지 않은 사람도 지도에서 장소를 찾고 저장할 수 있어요.

## 처음 켜기

Node.js 20.9 이상과 Supabase 계정이 필요해요.

1. **Supabase 프로젝트 만들기.** 지역은 서울(Seoul)을 고르세요.
2. **데이터 구조 넣기.** Supabase의 SQL Editor에 `supabase/migrations`의 `0001_core.sql`, `0002_categories.sql`, `0003_places.sql`, `0004_courses.sql`, `0005_bucket.sql`, `0006_bucket_categories.sql`, `0007_map_pins.sql`, `0008_feed_reviews.sql`, `0009_territory_social.sql`, `0010_profile_look.sql`, `0011_place_tools.sql`, `0012_agreements.sql`, `0013_our_page.sql`, `0014_rank_page.sql`, `0015_our_map.sql`, `0016_inquiries.sql`, `0017_place_requests.sql`, `0018_town_map.sql`, `0019_place_kinds.sql`, `0020_our_days.sql`, `0021_bucket_todos.sql`을 순서대로 붙여넣고 Run을 누르세요. 파일마다 한 번만 실행하면 돼요. 이미 일부를 넣었다면 그다음 번호부터 실행하세요.
3. **연결 정보 넣기.** `.env.example`을 복사해 `.env.local`을 만들고, Supabase의 API Keys 화면에서 Project URL과 Publishable key를 넣으세요. 앱에서는 Secret key를 쓰지 않아요. 아래 장소 불러오기를 할 때 내 컴퓨터에서만 써요.
4. **돌아올 주소 등록.** Supabase의 Authentication > URL Configuration에서 Site URL을 `http://localhost:3000`으로, Redirect URLs에 `http://localhost:3000/auth/callback**`을 넣으세요.
5. **실행.**

   ```bash
   npm install
   npm run dev
   ```

   http://localhost:3000 을 열고 이메일로 먼저 로그인해보세요.

두 사람 연결은 일반 창과 시크릿 창에서 서로 다른 이메일로 로그인하면 혼자서도 시험할 수 있어요.

## 네이버 지도

1. 네이버 클라우드 플랫폼에 가입하고 콘솔의 Maps에서 Application을 등록하세요. **Dynamic Map**을 고르세요.
2. Web 서비스 URL에 `http://localhost:3000`과 실제 주소를 넣으세요. 등록하지 않은 주소에서는 지도가 나오지 않아요.
3. 받은 Client ID를 `.env.local`의 `NEXT_PUBLIC_NAVER_MAP_KEY`에 넣으세요. 이 값은 화면에 드러나는 키라서 주소 등록이 보호 장치예요. Client Secret은 넣지 마세요.
4. 콘솔에서 하루 이용 한도를 정해두면 요금이 갑자기 나오는 일을 막을 수 있어요.

## 장소 목록 불러오기

네이버와 카카오는 검색 결과를 저장하지 못하게 해서, 장소 목록은 공공데이터로 만들어요.

1. 공공데이터포털에서 **소상공인시장진흥공단_상가(상권)정보** 파일을 내려받아 압축을 풀어요. 처음에는 서울 파일 하나로 시작하세요.
2. 먼저 살펴보기만 해요. 종류별 개수와 뺀 업종이 나와요.

   ```bash
   npm run places -- 서울파일.csv --date 2026-09-30
   ```

   `--date`에는 파일의 자료 기준일을 넣어요. 업종 규칙은 `scripts/shops.mjs`에서 바꿀 수 있어요.
3. 내용이 맞으면 `.env.import` 파일을 만들어 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_SECRET_KEY`를 넣고, 끝에 `--save`를 붙여 다시 실행해요. Secret key는 모든 규칙을 건너뛰는 열쇠라서 Vercel에 넣거나 남에게 보내면 안 돼요.

명령어를 쓰기 어렵다면 `--save` 대신 `--csv 서울.csv`를 붙여 파일로 만든 뒤, Supabase의 Table Editor에서 `places` 표에 CSV로 가져와도 돼요. 이 방법은 처음 한 번만 쓸 수 있어요.

자료는 분기마다 나와요. 새 파일로 같은 명령을 실행하면 새 가게가 더해지고, 그 지역에서 사라진 가게는 문 닫은 곳으로 바뀌어요. 한 지역은 한 번에 전부 넣어야 해요.

## 중복 장소 합치기

회원이 알려준 중복은 Supabase의 SQL Editor에서 확인하고 합쳐요. 저장, 방문일, 버킷 후기가 남길 장소로 옮겨지고, 되돌릴 수 없어요.

```sql
select r.id, a.name, a.address, b.name, b.address, r.place_id, r.same_as
from place_reports r join places a on a.id = r.place_id left join places b on b.id = r.same_as where r.done_at is null;

select private.merge_places('없앨 장소 id', '남길 장소 id');
```

## 코스와 내 위치

- 코스는 만든 사람 것이에요. 연결한 동안에는 둘 다 보고 고칠 수 있고, 연결을 끊으면 만든 사람에게만 남아요.
- 방문 인증은 0039에서 없앴어요. 회원의 위치는 서버로 받지 않고, 지도에서 내 위치를 볼 때 휴대폰 안에서만 써요.
- 위치 확인은 `https` 주소와 `localhost`에서만 돼요. 휴대폰에서 시험하려면 Vercel에 올린 주소로 여세요.

## 버킷리스트

- 저장한 장소가 목록이 되고, 다녀와서 둘 다 후기를 남기면 채워져요. 한 사람이 한 장소에 하나씩 써요.
- 카테고리를 직접 만들어 장소를 묶을 수 있어요(20개까지, 이름 12자까지). 한 장소를 여러 카테고리에 담아도 돼요. 연결한 뒤에 만든 카테고리는 둘이 함께 고쳐요.
- 검색은 장소 이름, 주소, 종류, 카테고리 이름, 후기에서 찾아요.
- 이 후기는 둘만 보는 글이에요. 공개 후기를 만들 때 이 표(`bucket_notes`)를 읽지 않게 하세요. 재방문 후기(날짜를 달리해 3번까지)는 공개 후기 쪽에 만들어요.
- 연결 전에 혼자 쓴 후기는 나만 봐요. 연결한 뒤에도 본인이 바꿔야 상대방에게 보여요.

## 피드와 공개 후기

- 피드는 기본이 우리만 보기예요. 공개로 올리면 로그인한 회원 모두가 봐요. 서브가 공개로 올린 글과 후기는 대표자가 승인해야 보여요.
- 사진은 Supabase Storage의 `photos` 보관함에 1440px로 줄여 넣어요. 다시 그릴 때 촬영 위치 정보가 사라져요. 무료 요금제의 보관함은 1GB라서 사진이 늘면 용량을 확인하세요.
- 공개 후기는 날짜를 달리해 한 장소에 3번까지 쓰고, 별점은 한 팀이 한 표예요.
- 서로 다른 세 명이 신고하면 가려져요. SQL Editor에서 `select * from content_reports where done_at is null;`로 확인하고, 문제가 없으면 `posts`나 `reviews`의 `hidden`을 `false`로 돌린 뒤 `done_at`을 채우세요.

## 지역 점령

- 장소를 넣은 피드 글 10점(같은 장소는 한 번, 하루 5개까지), 장소를 적은 공개 글이 받은 좋아요 1점(글마다 30점까지)이 쌓여요. 연결한 회원은 둘이 한 팀이에요. 규칙은 `0009_territory_social.sql`의 `private.scores`에 있어요.
- 예전에 방문 인증으로 얻은 점수는 `checkins`에 그대로 남아요. 이상한 점수는 관리자 탭의 점수 메뉴에서 빼요.

## 약관

- 문구는 `lib/legal.ts`에 있어요. 다른 사람에게 열기 전에 전문가 확인을 받으세요. 운영자 이름과 문의 이메일은 환경 변수 `NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_CONTACT_EMAIL`에 넣어요.
- `TERMS_DATE`를 올리면 모든 회원에게 다시 동의를 받아요.
- 회원의 위치를 받는 기능이 있어서 위치기반서비스사업 신고 대상인지 확인해야 해요.

## 카카오 로그인

1. 카카오 디벨로퍼스에서 앱을 만들고 카카오 로그인을 켜세요.
2. 플랫폼 키의 REST API 키에 Redirect URI로 `https://<프로젝트>.supabase.co/auth/v1/callback`을 등록하세요.
3. 동의항목에서 닉네임과 프로필 사진을 켜세요. 이메일(account_email)은 비즈 앱만 켤 수 있어요. 개인 개발자도 비즈 앱으로 바꿀 수 있어요.
4. Supabase의 Authentication > Providers > Kakao에 REST API 키와 Client Secret을 넣으세요. 이메일을 받지 않는다면 Allow users without an email을 켜세요.

로그인할 때 KOE205 오류가 나면 이메일 동의항목이 꺼져 있는 거예요.

## 인터넷에 올리기 (Vercel)

1. 이 폴더를 GitHub 비공개 저장소에 올리고 Vercel에서 가져오세요.
2. Vercel 환경 변수에 `.env.local`의 네 값을 넣으세요. `NEXT_PUBLIC_SITE_URL`은 실제 주소로 바꾸세요.
3. Supabase의 Site URL과 Redirect URLs에도 실제 주소를 추가하세요.

이메일 로그인을 실제 사용자에게 열기 전에 Supabase에서 메일 발송(SMTP)을 따로 연결하세요. 기본 메일은 시험용이라 보내는 수가 적어요.

## 30일 지난 기록 지우기

연결을 끊으면 함께 쓴 기념일과 버킷 후기는 30일 뒤부터 아무도 볼 수 없어요. 각자 저장한 장소와 방문일은 계속 남아요. 내가 만든 코스도 남아요. 실제로 지우려면 Supabase의 Integrations에서 Cron을 켜고 SQL Editor에서 한 번 실행하세요.

```sql
select cron.schedule('ourly-purge', '10 19 * * *', 'select private.purge_ended_couples()');
```

매일 한국 시간 새벽 4시 10분에 실행돼요.

## 시험

```bash
npm test          # 데이터 규칙, 날짜, 지도 링크, 코스, 공공데이터
npm run typecheck
npm run build
```

## 폴더

- `supabase/migrations`: 데이터 구조와 권한 규칙. 중요한 규칙은 모두 여기에서 지켜요.
- `app`: 화면과 서버 동작
- `components`: 지도, 코스, 캐릭터, 초대 버튼
- `lib`: 날짜, 캐릭터, 유튜브 주소, 지도 처리
- `scripts`: 공공데이터 장소 불러오기
- `tests`: 자동 시험

`.env.local`은 GitHub에 올라가지 않게 막아두었어요. 키를 채팅이나 메신저로 보내지 마세요.
