# BBS (웹 게시판)

데이터베이스 실습 과제로 혼자 개발한 웹 게시판입니다. Express에서 요청과 세션을 처리하고, Oracle Database에 회원·게시글·댓글 정보를 저장합니다. 화면은 EJS로 렌더링합니다.

## 주요 기능

| 범위 | 원본 코드와 보고서에서 확인한 구현 |
| --- | --- |
| 회원 | 회원가입, 로그인·로그아웃, 회원 정보와 비밀번호 변경 |
| 게시글 | 작성·조회·수정·삭제, 조회수와 좋아요·싫어요, 목록 정렬과 페이지 나누기, 제목·작성자·내용 검색 |
| 첨부파일 | 업로드·다운로드, 게시글 수정 시 기존 파일 유지·교체·삭제 |
| 댓글 | 댓글·대댓글 작성, 댓글 수정·삭제, 좋아요·싫어요 |

Express 기본 구조의 서버 시작 코드와 기본 라우트는 `bin/www`, `routes/index.js`, `routes/users.js`에 남아 있습니다. 개인 과제로 구현한 게시판 기능은 `routes/bbs.js`와 `views/bbs/`에 모여 있습니다. 별도의 과제 제공본은 자료에 없어 기본 구조 외에 어느 코드가 사전에 제공됐는지는 확인하지 못했습니다.

## 기술 스택

- **서버** Node.js, Express, express-session
- **화면** EJS, CSS, Bootstrap과 Bootstrap Icons
- **데이터베이스** Oracle Database, node-oracledb(Thin 모드)
- **파일 업로드** Multer

## 폴더 구조

```text
.
├── app.js                 Express 앱과 라우터 설정
├── config.js              환경 변수 로드 및 검증
├── bin/www                HTTP 서버 진입점
├── db/schema.sql          회원·게시글·댓글 테이블과 시퀀스
├── public/stylesheets/    정적 스타일시트
├── routes/                게시판 및 기본 라우트
├── views/bbs/              게시판 EJS 템플릿
├── package.json           실행 명령과 의존성
└── .env.example           로컬 설정 예시
```

## 로컬 실행

Node.js 22.9 이상과 접속 가능한 Oracle Database가 필요합니다.

1. 별도의 테스트용 Oracle 스키마를 준비하고, 해당 계정으로 접속해 SQL Developer 또는 SQLcl에서 [`db/schema.sql`](db/schema.sql)을 실행합니다. 스크립트는 테이블과 시퀀스를 생성합니다.
2. 저장소 루트에서 의존성을 설치하고 설정 파일을 만듭니다.

   ```sh
   npm ci
   cp .env.example .env
   ```

3. `.env`의 `DB_USER`, `DB_PASSWORD`, `DB_CONNECT_STRING`을 테스트 스키마에 맞게 설정합니다. 접속 문자열 형식은 `호스트:포트/서비스명`입니다. `SESSION_SECRET`에는 이 환경 전용의 무작위 값을 설정합니다.
4. `npm start`를 실행한 후 [http://127.0.0.1:3000/bbs](http://127.0.0.1:3000/bbs)를 엽니다. 첨부파일 폴더 `public/uploads/`는 앱 시작 시 생성됩니다.

## 검증 결과와 한계

- **실행 확인** WSL의 Node.js 24.18.0에서 `npm ci` 및 `npm start`, 필수 설정 누락 시 시작 중단, JavaScript 구문 검사, EJS 템플릿 10개 컴파일을 확인했습니다.
- **HTTP 응답 확인** 게시판 주소 리다이렉트, 로그인·회원가입·글쓰기 화면, 로그인하지 않은 상태의 로그아웃 응답, 가입 폼의 비밀번호 확인 불일치 응답, 정적 CSS, 404 응답을 확인했습니다.
- **가짜 DB 응답으로 확인** 목록 렌더링, 정렬과 페이지 나누기 쿼리 생성, 제목 검색 라우트를 확인했습니다. 이 테스트는 Oracle에서 SQL을 실행하지 않습니다.
- **의존성 확인** `npm audit --omit=dev` 실행 결과 보고된 취약점은 0건이었습니다.
- **검증 범위 밖** 실제 Oracle 스키마 적용과 연결, 회원·게시글·댓글 데이터 저장, 첨부파일 업로드·다운로드는 이번 환경에서 실행하지 못했습니다. 세션은 기본 메모리 저장소를 사용하는 로컬 실습 구성입니다.
