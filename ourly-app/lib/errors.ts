const TEXT: Record<string, string> = {
  not_signed_in: '로그인이 필요해요.', no_profile: '먼저 내 정보를 등록해주세요.', no_couple: '아직 우리 공간이 없어요.',
  already_connected: '이미 연결된 상대방이 있어요.', invalid_invite: '초대 링크가 만료됐거나 이미 사용됐어요. 새 링크를 받아주세요.',
  own_invite: '내가 만든 링크예요. 상대방에게 보내주세요.', not_connected: '상대방과 연결한 뒤에 할 수 있어요.',
  need_partner: '상대방이 동의해야 바뀌어요.', no_request: '이미 처리된 요청이에요.', rep_only: '대표자만 승인할 수 있어요.',
  visit_first: '공개는 다녀온 뒤에 할 수 있어요.', not_found: '찾을 수 없어요. 새로고침해주세요.',
  same_link: '같은 지도 링크로 이미 등록된 장소가 있어요.', similar: '가까운 곳에 비슷한 이름의 장소가 있어요.',
  too_many: '하루에 50곳까지 등록할 수 있어요.', already_public: '이미 공개된 같은 장소가 있어요. 그 장소를 저장해주세요.',
  bad_count: '장소를 1곳에서 10곳까지 담아주세요.', same_place: '같은 장소는 한 번만 담을 수 있어요.', too_many_courses: '코스는 200개까지 만들 수 있어요.',
  changed: '그사이 상대방이 코스를 고쳤어요. 취소를 누르면 바뀐 코스를 볼 수 있어요.', bad_day: '날짜를 확인해주세요. 오늘이나 이전 날짜, 기간이 있는 곳은 그 기간 안에서 고를 수 있어요.',
  not_open: '지금 열려 있는 장소에서만 인증할 수 있어요.', already_checked: '이미 인증한 장소예요.', day_limit: '방문 인증은 하루에 5곳까지 할 수 있어요.',
  already_noted: '이미 후기를 남겼어요. 고치기를 눌러 바꿀 수 있어요.',
  same_category: '같은 이름의 카테고리가 있어요.', category_limit: '카테고리는 20개까지 만들 수 있어요.',
  photo_count: '사진은 1장에서 5장까지 올릴 수 있어요.', too_many_posts: '하루에 30개까지 올릴 수 있어요.', private_place: '우리만 보는 장소에는 공개 후기를 쓸 수 없어요.', bad_stars: '별점을 골라주세요.',
  too_many_comments: '댓글은 하루에 100개까지 쓸 수 있어요.',
  not_creator: '이 장소를 등록한 사람만 지울 수 있어요.',
  too_young: '만 14세 이상만 가입할 수 있어요.', need_agree: '필수 약관에 동의해주세요.', need_location: '위치정보 이용에 동의해야 방문 인증을 할 수 있어요.',
  need_name: '우리 이름을 적어주세요.', bad_video: '유튜브 영상 링크를 확인해주세요.',
  ask_closed: '지금은 문의를 받지 않아요.', too_many_asks: '문의는 하루에 5번까지 보낼 수 있어요.', wait_reply: '답장을 받은 뒤에 더 보낼 수 있어요.', empty_reply: '답장을 적어주세요.',
  too_many_requests: '요청은 하루에 10번까지 할 수 있어요.', already_requested: '이미 요청한 장소예요. 답을 기다려주세요.', need_pin: '지도에서 핀을 맞춰주세요.',
  same_day: '이날은 이미 후기를 썼어요. 다른 날짜를 골라주세요.', review_limit: '한 장소에는 3번까지 쓸 수 있어요.',
  weak_gps: '위치가 정확하지 않아요. 하늘이 보이는 곳에서 다시 눌러주세요.',
}
/** 데이터베이스 오류를 사람이 읽을 말로 바꾼다. 모르는 오류의 내용은 화면에 내보내지 않는다. */
export const errorText = (e: { message?: string } | null | undefined) =>
  (e?.message && TEXT[e.message]) || '잠시 문제가 생겼어요. 조금 뒤에 다시 해주세요.'
