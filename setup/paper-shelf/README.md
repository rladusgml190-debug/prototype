# 나눔용 논문책장

`paper-shelf/`는 초대 코드로 여는 나눔용 책장이에요. 논문·표시·노트는 쓰는 사람의 기기에만 저장돼요.

- 화면: `python3 setup/paper-shelf/build.py <책장 원본 폴더>`로 다시 만들어요. `share.js`, `share.css`, `manifest.json`, `icon.png`, `og.jpg`는 직접 고치는 파일이에요.
- 서버: `schema.sql`은 표와 한도, `fn/index.ts`는 Supabase 함수 `paper-shelf-ai`(verify_jwt 끔, 초대 코드로 직접 확인)예요.
- 열쇠: 함수 비밀값 `ANTHROPIC_API_KEY`. 저장소에는 열쇠도 초대 코드도 넣지 않아요.
- 한도: `ps_config`에서 모델, 코드별 하루 금액, 전체 한 달 금액, 코드마다 쓸 수 있는 기기 수를 바꿔요.
