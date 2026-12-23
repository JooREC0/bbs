/* =====================================================
   1. 회원 테이블 LOGIN
   - 회원가입, 로그인, 회원정보 수정에 사용
   - PASSWORD는 암호화된 비밀번호 저장
   - SALT는 비밀번호 암호화에 사용
   ===================================================== */

CREATE TABLE LOGIN (
    ID VARCHAR2(256 BYTE) NOT NULL,
    PASSWORD VARCHAR2(256 BYTE) NOT NULL,
    NAME VARCHAR2(256 BYTE) NOT NULL,
    EMAIL VARCHAR2(256 BYTE),
    OK NUMBER(1,0) DEFAULT 1,
    SALT VARCHAR2(20 BYTE),

    CONSTRAINT PK_LOGIN PRIMARY KEY (ID)
);


/* =====================================================
   2. 게시글 테이블 BBS
   - 게시글 번호, 제목, 작성자, 내용, 작성일 저장
   - OK는 게시글 활성화 여부
   - COUNT는 조회수
   - FILENAME, ORG_FILENAME은 첨부파일 저장명/원본명
   - GOOD, BAD는 좋아요/나빠요 수
   ===================================================== */

CREATE TABLE BBS (
    NO NUMBER(10,0) NOT NULL,
    TITLE VARCHAR2(255 BYTE),
    WRITER VARCHAR2(255 BYTE),
    CONTENT VARCHAR2(4000 BYTE),
    REGDATE DATE,
    OK NUMBER(1,0) DEFAULT 1,
    COUNT NUMBER(38,0) DEFAULT 0,
    FILENAME VARCHAR2(300 BYTE),
    ORG_FILENAME VARCHAR2(300 BYTE),
    GOOD NUMBER DEFAULT 0,
    BAD NUMBER DEFAULT 0,

    CONSTRAINT PK_BBS PRIMARY KEY (NO)
);


/* =====================================================
   3. 게시글 번호 시퀀스 BBS_SEQ
   - 게시글 작성 시 NO 값을 자동 증가시키기 위해 사용
   ===================================================== */

CREATE SEQUENCE BBS_SEQ
START WITH 1
INCREMENT BY 1
NOCACHE;


/* =====================================================
   4. 댓글 / 대댓글 테이블 BBSW
   - 댓글 번호, 게시글 번호, 작성자, 댓글 내용 저장
   - PARENT_NO가 0이면 일반 댓글
   - PARENT_NO가 0이 아니면 대댓글
   - WGOOD, WBAD는 댓글 좋아요/나빠요 수
   ===================================================== */

CREATE TABLE BBSW (
    NO NUMBER(10,0) NOT NULL,
    BBS_NO NUMBER(10,0),
    WRITER VARCHAR2(255 BYTE),
    CONTENT VARCHAR2(1024 BYTE),
    REGDATE DATE,
    WCOUNT NUMBER(4,0) DEFAULT 0,
    OK NUMBER(1,0) DEFAULT 1,
    PARENT_NO NUMBER DEFAULT 0,
    WGOOD NUMBER DEFAULT 0,
    WBAD NUMBER DEFAULT 0,

    CONSTRAINT PK_BBSW PRIMARY KEY (NO)
);


/* =====================================================
   5. 댓글 번호 시퀀스 BBSW_SEQ
   - 댓글 작성 시 NO 값을 자동 증가시키기 위해 사용
   ===================================================== */

CREATE SEQUENCE BBSW_SEQ
START WITH 1
INCREMENT BY 1
NOCACHE;