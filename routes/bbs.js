// Express 모듈을 불러와 라우터를 생성한다.
// 이 파일은 /bbs 경로에 대한 게시판 관련 기능을 담당한다.
var express = require('express');
var router = express.Router();

// Oracle Database와 연결하기 위한 모듈
var oracledb = require('oracledb');

// 회원 비밀번호 암호화를 위한 crypto 모듈
var crypto = require('crypto');

// 첨부파일 업로드 처리를 위한 multer 모듈
var multer = require('multer');

// 파일 경로 처리를 위한 path 모듈
var path = require('path');

// 파일 및 폴더 존재 여부 확인, 삭제 등을 위한 fs 모듈
var fs = require('fs');

// OracleDB에서 INSERT, UPDATE, DELETE 실행 시 자동 COMMIT 되도록 설정
oracledb.autoCommit = true;

// Oracle Database 접속 정보
var dbconfig = require('../config').database;

/* =========================
   파일 업로드 폴더 설정
   public/uploads 폴더에 첨부파일을 저장한다.
========================= */

// 현재 bbs.js 파일 기준으로 ../public/uploads 경로를 만든다.
var uploadDir = path.join(__dirname, "../public/uploads");

// uploads 폴더가 없으면 자동으로 생성한다.
// 파일 업로드 시 폴더가 없어서 오류가 나는 것을 방지한다.
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

/* =========================
   파일 업로드 설정
   multer를 이용하여 파일 저장 위치와 파일명을 지정한다.
========================= */

var storage = multer.diskStorage({
  // 업로드된 파일이 저장될 폴더 지정
  destination: function(req, file, cb) {
    cb(null, uploadDir);
  },

  // 서버에 저장될 파일명 지정
  // Date.now()를 붙여 같은 이름의 파일이 업로드되어도 중복되지 않게 한다.
  filename: function(req, file, cb) {
    var saveFileName = Date.now() + "_" + file.originalname;
    cb(null, saveFileName);
  }
});

// 위 storage 설정을 이용해 multer 업로드 객체 생성
var upload = multer({ storage: storage });

/* =========================
   기본 이동
   /bbs 로 접속하면 /bbs/list 로 이동한다.
========================= */
router.get('/', function(req, res, next) {
  res.redirect('/bbs/list');
});

/* =========================
   로그인 화면
========================= */
router.get('/login', function(req, res, next) {
  var code = 0;

  // 이미 로그인되어 있는 경우 errcode 3을 전달한다.
  if (req.session.user) {
    code = 3;
  }

  // login.ejs 화면 렌더링
  res.render('bbs/login', { errcode: code });
});

/* =========================
   로그아웃
========================= */
router.get('/logout', function(req, res, next) {
  // 세션에 user 정보가 있으면 로그인 상태
  if (req.session.user) {
    // 세션 삭제
    req.session.destroy(function(err) {
      if (err) {
        console.error("로그아웃 오류 : " + err);
        return;
      }

      res.send("<script>alert('로그아웃 되었습니다.'); location.href='/bbs/list';</script>");
    });
  } else {
    // 이미 로그아웃 상태인 경우
    res.send("<script>alert('이미 로그아웃 상태입니다.'); location.href='/bbs/list';</script>");
  }
});

/* =========================
   회원가입 화면
========================= */
router.get('/signup', function(req, res, next) {
  var code = 0;

  // 이미 로그인되어 있으면 회원가입 페이지 접근을 제한한다.
  if (req.session.user) {
    code = 1;
  }

  res.render('bbs/signup', { code: code });
});

/* =========================
   회원가입 저장
   입력값 검증 후 비밀번호를 암호화하여 LOGIN 테이블에 저장한다.
========================= */
router.post('/signupsave', function(req, res, next) {
  // 회원가입 폼에서 입력한 값 가져오기
  var id = req.body.id;
  var pw1 = req.body.pw1;
  var pw2 = req.body.pw2;
  var name = req.body.name;
  var email = req.body.email;

  var code = 0;

  // 비밀번호와 비밀번호 확인 값이 다르면 회원가입 불가
  if (pw1 != pw2) {
    code = 1;
    res.render('bbs/error', { errcode: code });
    return;
  }

  // 아이디, 비밀번호, 이름은 필수 입력값
  if (id == "" || pw1 == "" || name == "") {
    code = 2;
    res.render('bbs/error', { errcode: code });
    return;
  }

  // 비밀번호 암호화에 사용할 Salt 값 생성
  var salt = Math.round(new Date().valueOf() * Math.random()) + "";

  // 사용자가 입력한 비밀번호 + Salt 값을 SHA-512 방식으로 암호화
  var hashPassword = crypto
    .createHash("sha512")
    .update(pw1 + salt)
    .digest("base64");

  // 암호화된 비밀번호와 Salt 값을 LOGIN 테이블에 저장
  var sql = "INSERT INTO LOGIN(ID, PASSWORD, NAME, EMAIL, SALT) " +
            "VALUES('" + id + "', '" + hashPassword + "', '" + name + "', '" + email + "', '" + salt + "')";

  console.log("회원가입 SQL : " + sql);

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    connection.execute(sql, function(err, result) {
      if (err) {
        console.error("err : " + err);
        connection.release();

        // 중복 아이디 등 INSERT 오류 발생 시 errcode 3 처리
        code = 3;
        res.render('bbs/error', { errcode: code });
        return;
      }

      connection.release();

      // 회원가입 성공 후 로그인 화면으로 이동
      res.redirect('/bbs/login');
    });
  });
});

/* =========================
   회원 정보 수정 화면
   로그인한 사용자의 회원 정보를 조회하여 수정 화면에 출력한다.
========================= */
router.get('/updatesignup', function(req, res, next) {
  var code = 0;

  // 로그인하지 않은 사용자는 회원정보 수정 불가
  if (!req.session.user) {
    code = 4;
    res.render('bbs/error', { errcode: code });
    return;
  }

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 현재 로그인한 사용자의 ID, 이름, 이메일 조회
    var sql = "SELECT ID, NAME, EMAIL FROM LOGIN WHERE ID = '" + req.session.user.id + "'";

    console.log("회원 정보 수정 화면 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      // 조회한 회원 정보를 updatesignform.ejs로 전달
      res.render('bbs/updatesignform', rows);
      connection.release();
    });
  });
});

/* =========================
   회원 정보 수정 저장
   기존 비밀번호 확인 후 회원 정보를 수정한다.
   새 비밀번호를 입력한 경우 새 Salt와 암호화 비밀번호를 저장한다.
========================= */
router.post('/updatesignsave', function(req, res, next) {
  var id = req.body.id;
  var name = req.body.name;
  var email = req.body.email;

  var oldpw = req.body.oldpw;
  var pw1 = req.body.pw1;
  var pw2 = req.body.pw2;

  var code = 0;

  // 로그인하지 않은 사용자는 수정 불가
  if (!req.session.user) {
    code = 4;
    res.render('bbs/error', { errcode: code });
    return;
  }

  // 아이디와 이름은 공백 불가
  if (id == "" || name == "") {
    code = 2;
    res.render('bbs/error', { errcode: code });
    return;
  }

  // 회원정보를 수정하려면 기존 비밀번호를 반드시 입력해야 한다.
  if (oldpw == null || oldpw.trim() == "") {
    res.send("<script>alert('회원 정보를 수정하려면 기존 비밀번호를 입력해야 합니다.'); history.back();</script>");
    return;
  }

  // 새 비밀번호를 변경하려면 pw1, pw2 둘 다 입력해야 한다.
  if ((pw1 != "" && pw2 == "") || (pw1 == "" && pw2 != "")) {
    res.send("<script>alert('새 비밀번호를 변경하려면 새 비밀번호와 확인을 모두 입력해야 합니다.'); history.back();</script>");
    return;
  }

  // 새 비밀번호와 확인 값이 다르면 수정 불가
  if (pw1 != "" && pw2 != "" && pw1 != pw2) {
    code = 1;
    res.render('bbs/error', { errcode: code });
    return;
  }

  // 현재 로그인한 아이디
  var loginId = req.session.user.id;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 기존 비밀번호 검증을 위해 DB에 저장된 PASSWORD와 SALT 조회
    var selectSql = "SELECT PASSWORD, SALT FROM LOGIN WHERE ID = '" + loginId + "'";

    console.log("기존 비밀번호 확인 SQL : " + selectSql);

    connection.execute(selectSql, function(err, result) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      if (result.rows.length < 1) {
        connection.release();
        res.send("<script>alert('회원 정보를 찾을 수 없습니다.'); location.href='/bbs/list';</script>");
        return;
      }

      var dbHashPassword = result.rows[0][0];
      var dbSalt = result.rows[0][1];

      // 사용자가 입력한 기존 비밀번호를 DB의 Salt로 다시 암호화
      var oldHashPassword = crypto
        .createHash("sha512")
        .update(oldpw + dbSalt)
        .digest("base64");

      // 암호화 결과가 DB 비밀번호와 다르면 수정 불가
      if (oldHashPassword != dbHashPassword) {
        connection.release();
        res.send("<script>alert('기존 비밀번호가 틀립니다.'); history.back();</script>");
        return;
      }

      var updateSql = "";

      // 새 비밀번호를 입력한 경우 비밀번호까지 변경
      if (pw1 != "" && pw2 != "") {
        var newSalt = Math.round(new Date().valueOf() * Math.random()) + "";

        var newHashPassword = crypto
          .createHash("sha512")
          .update(pw1 + newSalt)
          .digest("base64");

        updateSql = "UPDATE LOGIN " +
                    "SET ID = '" + id + "', " +
                    "PASSWORD = '" + newHashPassword + "', " +
                    "NAME = '" + name + "', " +
                    "EMAIL = '" + email + "', " +
                    "SALT = '" + newSalt + "' " +
                    "WHERE ID = '" + loginId + "'";
      } else {
        // 새 비밀번호를 입력하지 않은 경우 기본 정보만 변경
        updateSql = "UPDATE LOGIN " +
                    "SET ID = '" + id + "', " +
                    "NAME = '" + name + "', " +
                    "EMAIL = '" + email + "' " +
                    "WHERE ID = '" + loginId + "'";
      }

      console.log("회원 정보 수정 저장 SQL : " + updateSql);

      connection.execute(updateSql, function(err, rows) {
        if (err) {
          console.error("err : " + err);
          connection.release();
          return;
        }

        // 아이디가 변경될 수 있으므로 세션의 id도 변경
        req.session.user.id = id;

        connection.release();

        res.send("<script>alert('회원 정보가 수정되었습니다.'); location.href='/bbs/list';</script>");
      });
    });
  });
});

/* =========================
   게시글 개수 조회 함수
   목록 화면의 Total Posts와 페이징 계산에 사용한다.
========================= */
async function countRecord() {
  return new Promise(function(resolve, reject) {
    oracledb.getConnection(dbconfig, function(err, connection) {
      if (err) {
        console.error("DB 연결 오류 : " + err);
        reject(err);
        return;
      }

      // 삭제되지 않은 게시글만 계산한다.
      var sql = "SELECT COUNT(*) FROM BBS WHERE OK = 1";

      connection.execute(sql, function(err, row_count) {
        if (err) {
          console.error("err : " + err);
          connection.release();
          reject(err);
          return;
        }

        var totalRecords = Number(row_count.rows[0][0]);

        console.log("total Records is " + totalRecords);

        connection.release();
        resolve(totalRecords);
      });
    });
  });
}

/* =========================
   로그인 처리
   입력한 비밀번호를 Salt와 함께 암호화한 뒤 DB 값과 비교한다.
========================= */
router.post('/logincheck', function(req, res, next) {
  var id = req.body.id;
  var pw = req.body.password;
  var code = 0;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 입력한 아이디의 회원 정보 조회
    var sql = "SELECT OK, PASSWORD, SALT FROM LOGIN WHERE ID = '" + id + "'";

    console.log("로그인 SQL : " + sql);

    connection.execute(sql, function(err, result) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      // 아이디가 없으면 로그인 실패
      if (result.rows.length < 1) {
        console.log("로그인 아이디가 없습니다.");
        code = 1;
        connection.release();
        res.render('bbs/login', { errcode: code });
        return;
      }

      var dbHashPassword = result.rows[0][1];
      var dbSalt = result.rows[0][2];

      // 입력한 비밀번호를 DB의 Salt와 함께 암호화
      var hashPassword = crypto
        .createHash("sha512")
        .update(pw + dbSalt)
        .digest("base64");

      // 암호화 결과가 DB에 저장된 비밀번호와 같으면 로그인 성공
      if (hashPassword == dbHashPassword) {
        if (req.session.user) {
          console.log("이미 로그인 되어 있습니다.");
        } else {
          console.log("새로운 세션을 만듭니다.");

          // 세션에 로그인 사용자 정보 저장
          req.session.user = {
            id: id,
            authorized: true
          };
        }

        connection.release();
        res.send("<script>alert('로그인 되었습니다.'); location.href='/bbs/list';</script>");
        return;
      } else {
        // 비밀번호 불일치
        console.log("패스워드가 틀렸습니다.");
        code = 2;
        connection.release();
        res.render('bbs/login', { errcode: code });
        return;
      }
    });
  });
});

/* =========================
   게시글 목록
   페이징, 정렬, 첨부파일 표시 정보를 함께 조회한다.
========================= */
router.get('/list', async function(req, res) {
  var stNum = 0;
  var totalRecords = 0;
  var totalPage = 0;
  var firstPage = 0;
  var lastPage = 0;
  var currentPage = 1;
  var blockSize = 5;
  var pageSize = 5;

  // 정렬 기준과 정렬 방향
  var sort = req.query.sort || 'NO';
  var order = req.query.order || 'DESC';

  // SQL Injection 방지를 위해 허용된 정렬 컬럼과 방향만 사용
  var allowedSort = ['NO', 'TITLE', 'WRITER'];
  var allowedOrder = ['ASC', 'DESC'];

  if (!allowedSort.includes(sort)) {
    sort = 'NO';
  }

  if (!allowedOrder.includes(order)) {
    order = 'DESC';
  }

  try {
    // 전체 게시글 수 조회
    totalRecords = await countRecord();

    // 현재 페이지 번호
    if (req.query.currentPage != undefined) {
      currentPage = parseInt(req.query.currentPage);
    }

    // 전체 페이지 수 계산
    totalPage = Math.ceil(totalRecords / pageSize);

    if (totalPage < 1) {
      totalPage = 1;
    }

    // 페이지 블록 계산
    firstPage = Math.floor((currentPage - 1) / blockSize) * blockSize + 1;
    lastPage = firstPage + blockSize - 1;

    if (lastPage > totalPage) {
      lastPage = totalPage;
    }

    // Oracle OFFSET 시작 위치
    stNum = (currentPage - 1) * pageSize;

    oracledb.getConnection(dbconfig, function(err, connection) {
      if (err) {
        console.error("DB 연결 오류 : " + err);
        return;
      }

      // 게시글 목록 조회
      // FILENAME, ORG_FILENAME을 함께 조회하여 목록에서 첨부파일 여부를 표시한다.
      var sql = "SELECT NO, TITLE, WRITER, CONTENT, " +
                "to_char(REGDATE,'yyyy-mm-dd hh24:mi:ss'), OK, COUNT, FILENAME, ORG_FILENAME " +
                "FROM BBS " +
                "WHERE OK = 1 " +
                "ORDER BY " + sort + " " + order + " " +
                "OFFSET " + stNum + " ROWS FETCH NEXT " + pageSize + " ROWS ONLY";

      console.log("게시글 목록 SQL : " + sql);

      connection.execute(sql, function(err, rows) {
        if (err) {
          console.error("err : " + err);
          connection.release();
          return;
        }

        // list.ejs로 게시글 목록과 페이징 정보를 전달
        res.render('bbs/list', {
          data: rows,
          currentPage: currentPage,
          totalRecords: totalRecords,
          pageSize: pageSize,
          totalPage: totalPage,
          blockSize: blockSize,
          firstPage: firstPage,
          lastPage: lastPage,
          stNum: stNum,
          sort: sort,
          order: order,
          user: req.session.user
        });

        connection.release();
      });
    });
  } catch (err) {
    console.error("list 오류 : " + err);
  }
});

/* =========================
   글 작성 화면
   로그인한 사용자 아이디를 작성자로 전달한다.
========================= */
router.get('/form', function(req, res, next) {
  var id = 0;

  // 로그인 상태이면 세션의 id를 작성자로 사용
  if (req.session.user) {
    id = req.session.user.id;
  }

  res.render('bbs/form', { id: id });
});

/* =========================
   글 저장
   제목/내용 공백 검사, 파일 업로드, DB 저장을 처리한다.
========================= */
router.post('/save', upload.single('userfile'), function(req, res, next) {
  console.log("========== 파일 업로드 확인 ==========");
  console.log("req.file : ", req.file);
  console.log("req.body : ", req.body);
  console.log("====================================");

  var title = req.body.brdtitle;
  var content = req.body.brdmemo;
  var writer = req.body.brdwriter;

  var filename = "";
  var orgFilename = "";

  // 제목 공백 검사
  if (title == null || title.trim() == "") {
    res.send("<script>alert('제목은 공백일 수 없습니다.'); history.back();</script>");
    return;
  }

  // 내용 공백 검사
  if (content == null || content.trim() == "") {
    res.send("<script>alert('글내용은 공백일 수 없습니다.'); history.back();</script>");
    return;
  }

  title = title.trim();
  content = content.trim();

  // 첨부파일이 있으면 서버 저장 파일명과 원본 파일명을 저장한다.
  if (req.file) {
    filename = req.file.filename;
    orgFilename = req.file.originalname;
  }

  console.log("DB에 저장할 filename : " + filename);
  console.log("DB에 저장할 orgFilename : " + orgFilename);

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 게시글 저장 SQL
    var sql = "INSERT INTO BBS(NO, TITLE, CONTENT, WRITER, REGDATE, OK, COUNT, FILENAME, ORG_FILENAME, GOOD, BAD) " +
              "VALUES(bbs_seq.nextval, '" +
              title + "', '" +
              content + "', '" +
              writer + "', " +
              "sysdate, 1, 0, '" +
              filename + "', '" +
              orgFilename + "', 0, 0)";

    console.log("글 저장 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 저장 후 목록으로 이동
      res.redirect('/bbs/list');
    });
  });
});

/* =========================
   조회수 증가
   게시글 번호 또는 제목 클릭 시 상세보기 전에 조회수를 1 증가시킨다.
========================= */
router.get('/read_count', function(req, res) {
  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var brdno = req.query.brdno;

    // COUNT가 NULL이어도 정상 증가하도록 NVL 사용
    var sql = "UPDATE BBS SET COUNT = NVL(COUNT, 0) + 1 WHERE NO = " + brdno;

    console.log("조회수 증가 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 조회수 증가 후 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   게시글 읽기 함수
   게시글 상세보기 정보를 DB에서 조회한다.
========================= */
async function read_bbs(brdno) {
  return new Promise(function(resolve, reject) {
    oracledb.getConnection(dbconfig, function(err, connection) {
      if (err) {
        console.error("DB 연결 오류 : " + err);
        reject(err);
        return;
      }

      // 게시글 상세 정보 조회
      // 첨부파일, 좋아요, 나빠요 정보까지 함께 가져온다.
      var sql = "SELECT NO, TITLE, WRITER, CONTENT, " +
                "to_char(REGDATE,'yyyy-mm-dd hh24:mi:ss'), OK, COUNT, FILENAME, ORG_FILENAME, GOOD, BAD " +
                "FROM BBS " +
                "WHERE NO = " + brdno;

      console.log("글 읽기 SQL : " + sql);

      connection.execute(sql, function(err, retBBS) {
        if (err) {
          console.error("err : " + err);
          connection.release();
          reject(err);
          return;
        }

        connection.release();

        // 조회 결과 반환
        resolve(retBBS);
      });
    });
  });
}

/* =========================
   게시글 읽기 + 댓글 목록
   상세보기 화면에 게시글 정보와 댓글 목록을 함께 전달한다.
========================= */
router.get('/read', function(req, res, next) {
  var brdno = req.query.brdno;

  console.log("req.query.brdno : " + brdno);

  // 먼저 게시글 정보를 조회한다.
  read_bbs(brdno).then(function(retBBS) {
    oracledb.getConnection(dbconfig, function(err, connection) {
      if (err) {
        console.error("DB 연결 오류 : " + err);
        return;
      }

      // 댓글 목록 조회 SQL
      // PARENT_NO가 0이면 일반 댓글, 0이 아니면 대댓글이다.
      // 최신 댓글이 위에 오고, 대댓글은 해당 부모 댓글 아래에 오도록 정렬한다.
      var sql = "SELECT NO, BBS_NO, PARENT_NO, WRITER, CONTENT, " +
          "to_char(REGDATE, 'yyyy-mm-dd'), WCOUNT, OK, WGOOD, WBAD " +
          "FROM BBSW " +
          "WHERE BBS_NO = " + brdno + " " +
          "AND OK = 1 " +
          "ORDER BY " +
          "CASE WHEN PARENT_NO = 0 THEN NO ELSE PARENT_NO END DESC, " +
          "CASE WHEN PARENT_NO = 0 THEN 0 ELSE 1 END ASC, " +
          "NO ASC";

      console.log("댓글 목록 SQL : " + sql);

      connection.execute(sql, function(err, rows) {
        if (err) {
          console.error("err : " + err);
          connection.release();
          return;
        }

        // read.ejs에 게시글, 댓글, 로그인 사용자 정보를 전달한다.
        // user는 작성자만 수정/삭제 버튼을 보이게 하기 위해 사용한다.
        res.render('bbs/read', {
          bbs: retBBS,
          wbbs: rows,
          user: req.session.user
        });

        connection.release();
      });
    });
  }).catch(function(err) {
    console.error("read 오류 : " + err);
  });
});

/* =========================
   댓글 좋아요
   특정 댓글의 WGOOD 값을 1 증가시킨다.
========================= */
router.get('/comment/good', function(req, res, next) {
  var brdno = req.query.brdno;
  var comment_no = req.query.comment_no;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var sql = "UPDATE BBSW SET WGOOD = NVL(WGOOD, 0) + 1 WHERE NO = " + comment_no;

    console.log("댓글 좋아요 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 다시 해당 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   댓글 나빠요
   특정 댓글의 WBAD 값을 1 증가시킨다.
========================= */
router.get('/comment/bad', function(req, res, next) {
  var brdno = req.query.brdno;
  var comment_no = req.query.comment_no;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var sql = "UPDATE BBSW SET WBAD = NVL(WBAD, 0) + 1 WHERE NO = " + comment_no;

    console.log("댓글 나빠요 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 다시 해당 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   댓글 저장
   이전 방식의 댓글 저장 라우터이다.
   현재는 /comment/save 라우터와 기능이 유사하다.
========================= */
router.post('/wsave', function(req, res, next) {
  if (!req.session.user) {
    res.render('bbs/error', { errcode: 6 });
    return;
  }

  var bbsno = req.body.bbsno;
  var content = req.body.wbrdmemo;
  var writer = req.session.user.id;

  if (content == null || content.trim() == "") {
    res.redirect('/bbs/read?brdno=' + bbsno);
    return;
  }

  content = content.trim();

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 일반 댓글 저장
    var sql = "INSERT INTO BBSW(NO, BBS_NO, PARENT_NO, WRITER, CONTENT, REGDATE, WCOUNT, OK, WGOOD, WBAD) " +
              "VALUES(bbsw_seq.nextval, " +
              bbsno + ", 0, '" +
              writer + "', '" +
              content + "', sysdate, 0, 1, 0, 0)";

    console.log("댓글 저장 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();
      res.redirect('/bbs/read?brdno=' + bbsno);
    });
  });
});

/* =========================
   댓글 / 대댓글 저장
   parent_no가 0이면 일반 댓글, 0이 아니면 대댓글이다.
========================= */
router.post('/comment/save', function(req, res, next) {
  // 로그인한 사용자만 댓글 작성 가능
  if (!req.session.user) {
    res.render('bbs/error', { errcode: 6 });
    return;
  }

  var brdno = req.body.brdno;
  var content = req.body.content;

  // parent_no가 없으면 0으로 처리하여 일반 댓글로 저장
  var parent_no = req.body.parent_no || 0;
  var writer = req.session.user.id;

  // 댓글 내용 공백 검사
  if (content == null || content.trim() == "") {
    res.redirect('/bbs/read?brdno=' + brdno);
    return;
  }

  content = content.trim();

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 댓글 또는 대댓글 저장
    var sql = "INSERT INTO BBSW(NO, BBS_NO, PARENT_NO, WRITER, CONTENT, REGDATE, WCOUNT, OK, WGOOD, WBAD) " +
              "VALUES(bbsw_seq.nextval, " +
              brdno + ", " +
              parent_no + ", '" +
              writer + "', '" +
              content + "', sysdate, 0, 1, 0, 0)";

    console.log("댓글/대댓글 저장 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 저장 후 다시 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   댓글 수정
   댓글 작성자만 본인의 댓글을 수정할 수 있다.
========================= */
router.post('/comment/update', function(req, res, next) {
  // 로그인하지 않은 경우 댓글 수정 불가
  if (!req.session.user) {
    res.render('bbs/error', { errcode: 6 });
    return;
  }

  var brdno = req.body.brdno;
  var comment_no = req.body.comment_no;
  var content = req.body.content;
  var writer = req.session.user.id;

  // 수정 내용 공백 검사
  if (content == null || content.trim() == "") {
    res.redirect('/bbs/read?brdno=' + brdno);
    return;
  }

  content = content.trim();

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 댓글 번호와 작성자가 모두 일치해야 수정 가능
    var sql = "UPDATE BBSW SET CONTENT = '" + content + "' " +
              "WHERE NO = " + comment_no + " " +
              "AND WRITER = '" + writer + "'";

    console.log("댓글 수정 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 수정 후 다시 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   댓글 삭제
   실제 DELETE가 아니라 OK 값을 0으로 변경한다.
========================= */
router.get('/comment/delete', function(req, res, next) {
  // 로그인하지 않은 경우 삭제 불가
  if (!req.session.user) {
    res.render('bbs/error', { errcode: 6 });
    return;
  }

  var brdno = req.query.brdno;
  var comment_no = req.query.comment_no;
  var writer = req.session.user.id;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 댓글 번호와 작성자가 일치하는 댓글만 비활성화
    var sql = "UPDATE BBSW SET OK = 0 " +
              "WHERE NO = " + comment_no + " " +
              "AND WRITER = '" + writer + "'";

    console.log("댓글 삭제 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 삭제 후 다시 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   게시글 좋아요
   BBS 테이블의 GOOD 값을 1 증가시킨다.
========================= */
router.get('/good', function(req, res, next) {
  var brdno = req.query.brdno;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var sql = "UPDATE BBS SET GOOD = NVL(GOOD, 0) + 1 WHERE NO = " + brdno;

    console.log("게시글 좋아요 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 다시 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   게시글 나빠요
   BBS 테이블의 BAD 값을 1 증가시킨다.
========================= */
router.get('/bad', function(req, res, next) {
  var brdno = req.query.brdno;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var sql = "UPDATE BBS SET BAD = NVL(BAD, 0) + 1 WHERE NO = " + brdno;

    console.log("게시글 나빠요 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 다시 게시글 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   게시글 삭제
   작성자만 삭제 가능하며, 실제 삭제 대신 OK 값을 0으로 변경한다.
========================= */
router.get('/delete', function(req, res, next) {
  var brdno = req.query.brdno;
  var code = 0;

  // 로그인하지 않은 경우 삭제 불가
  if (!req.session.user) {
    code = 4;
    res.render('bbs/error', { errcode: code });
    return;
  }

  var loginId = req.session.user.id;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 게시글 번호와 작성자가 모두 일치해야 삭제 가능
    var sql = "UPDATE BBS SET OK = 0 " +
              "WHERE NO = " + brdno + " " +
              "AND WRITER = '" + loginId + "'";

    console.log("게시글 삭제 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // rowsAffected가 0이면 작성자가 아니거나 해당 글이 없는 경우
      if (rows.rowsAffected == 0) {
        code = 5;
        res.render('bbs/error', { errcode: code });
        return;
      }

      // 삭제 후 목록으로 이동
      res.redirect('/bbs/list');
    });
  });
});

/* =========================
   게시글 수정 화면
   작성자만 접근 가능하며, 기존 첨부파일 정보까지 조회한다.
========================= */
router.get('/update', function(req, res, next) {
  var brdno = req.query.brdno;
  var code = 0;

  // 로그인하지 않은 경우 수정 불가
  if (!req.session.user) {
    code = 4;
    res.render('bbs/error', { errcode: code });
    return;
  }

  var loginId = req.session.user.id;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 게시글 작성자와 로그인 사용자가 같을 때만 수정 화면 조회 가능
    var sql = "SELECT NO, TITLE, CONTENT, WRITER, to_char(REGDATE,'yyyy-mm-dd'), FILENAME, ORG_FILENAME " +
              "FROM BBS " +
              "WHERE NO = " + brdno + " " +
              "AND WRITER = '" + loginId + "'";

    console.log("게시글 수정 화면 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 조회 결과가 없으면 작성자가 아니므로 수정 불가
      if (rows.rows.length < 1) {
        code = 5;
        res.render('bbs/error', { errcode: code });
        return;
      }

      // updateform.ejs로 게시글 정보 전달
      res.render('bbs/updateform', rows);
    });
  });
});

/* =========================
   게시글 수정 저장
   제목, 내용 수정 및 첨부파일 변경/삭제를 처리한다.
========================= */
router.post('/updatesave', upload.single('userfile'), function(req, res, next) {
  var brdno = req.body.brdno;
  var title = req.body.brdtitle;
  var content = req.body.brdmemo;

  // 기존 첨부파일 정보
  var oldFilename = req.body.oldFilename;
  var oldOrgFilename = req.body.oldOrgFilename;

  // 첨부파일 삭제 체크 여부
  var deleteFile = req.body.deleteFile;

  var code = 0;

  // 로그인하지 않은 경우 수정 불가
  if (!req.session.user) {
    code = 4;
    res.render('bbs/error', { errcode: code });
    return;
  }

  if (!brdno) {
    res.redirect('/bbs/list');
    return;
  }

  // 제목 공백 검사
  if (title == null || title.trim() == "") {
    res.send("<script>alert('제목은 공백일 수 없습니다.'); history.back();</script>");
    return;
  }

  // 내용 공백 검사
  if (content == null || content.trim() == "") {
    res.send("<script>alert('글내용은 공백일 수 없습니다.'); history.back();</script>");
    return;
  }

  title = title.trim();
  content = content.trim();

  var loginId = req.session.user.id;

  // 기본값은 기존 파일 유지
  var filename = oldFilename || "";
  var orgFilename = oldOrgFilename || "";

  console.log("========== 게시글 수정 파일 확인 ==========");
  console.log("새 파일 : ", req.file);
  console.log("기존 저장 파일명 : " + oldFilename);
  console.log("기존 원본 파일명 : " + oldOrgFilename);
  console.log("삭제 체크 : " + deleteFile);
  console.log("=========================================");

  // 새 파일이 업로드된 경우 기존 파일을 삭제하고 새 파일 정보로 변경
  if (req.file) {
    filename = req.file.filename;
    orgFilename = req.file.originalname;

    if (oldFilename != null && oldFilename != "") {
      var oldFilePath = path.join(uploadDir, oldFilename);

      if (fs.existsSync(oldFilePath)) {
        fs.unlinkSync(oldFilePath);
        console.log("기존 첨부파일 삭제 완료 : " + oldFilePath);
      }
    }
  } else if (deleteFile == "Y") {
    // 새 파일은 없지만 기존 첨부파일 삭제 체크를 한 경우
    if (oldFilename != null && oldFilename != "") {
      var deleteFilePath = path.join(uploadDir, oldFilename);

      if (fs.existsSync(deleteFilePath)) {
        fs.unlinkSync(deleteFilePath);
        console.log("첨부파일 삭제 완료 : " + deleteFilePath);
      }
    }

    // DB 파일 정보 비우기
    filename = "";
    orgFilename = "";
  }

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    // 게시글 수정 SQL
    // 작성자만 수정 가능하도록 WHERE 조건에 WRITER를 포함한다.
    var sql = "UPDATE BBS " +
              "SET TITLE = '" + title + "', " +
              "CONTENT = '" + content + "', " +
              "FILENAME = '" + filename + "', " +
              "ORG_FILENAME = '" + orgFilename + "' " +
              "WHERE NO = " + brdno + " " +
              "AND WRITER = '" + loginId + "'";

    console.log("게시글 수정 저장 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      connection.release();

      // 수정된 행이 없으면 작성자가 아닌 경우
      if (rows.rowsAffected == 0) {
        code = 5;
        res.render('bbs/error', { errcode: code });
        return;
      }

      // 수정 완료 후 상세보기로 이동
      res.redirect('/bbs/read?brdno=' + brdno);
    });
  });
});

/* =========================
   검색
   제목, 작성자, 내용, 제목+내용 기준으로 게시글을 검색한다.
========================= */
router.get('/search', function(req, res, next) {
  var choice = req.query.choice;
  var search = req.query.search;

  var pageSize = 5;
  var blockSize = 5;
  var currentPage = 1;
  var totalRecords = 0;
  var totalPage = 1;
  var firstPage = 1;
  var lastPage = 1;
  var stNum = 0;

  oracledb.getConnection(dbconfig, function(err, connection) {
    if (err) {
      console.error("DB 연결 오류 : " + err);
      return;
    }

    var sql = "";

    // 제목 + 내용 검색
    if (choice == "TITLE_CONTENT") {
      sql = "SELECT NO, TITLE, WRITER, CONTENT, to_char(REGDATE,'yyyy-mm-dd hh24:mi:ss'), OK, COUNT, FILENAME, ORG_FILENAME " +
            "FROM BBS " +
            "WHERE OK = 1 " +
            "AND (TITLE LIKE '%" + search + "%' OR CONTENT LIKE '%" + search + "%') " +
            "ORDER BY NO DESC";
    } else {
      // 제목, 작성자, 내용 중 하나를 선택해서 검색
      sql = "SELECT NO, TITLE, WRITER, CONTENT, to_char(REGDATE,'yyyy-mm-dd hh24:mi:ss'), OK, COUNT, FILENAME, ORG_FILENAME " +
            "FROM BBS " +
            "WHERE OK = 1 " +
            "AND " + choice + " LIKE '%" + search + "%' " +
            "ORDER BY NO DESC";
    }

    console.log("검색 SQL : " + sql);

    connection.execute(sql, function(err, rows) {
      if (err) {
        console.error("err : " + err);
        connection.release();
        return;
      }

      // 검색 결과 개수와 페이지 수 계산
      totalRecords = rows.rows.length;
      totalPage = Math.ceil(totalRecords / pageSize);

      if (totalPage < 1) {
        totalPage = 1;
      }

      // 검색 결과도 list.ejs를 재사용하여 출력한다.
      res.render('bbs/list', {
        data: rows,
        currentPage: currentPage,
        totalRecords: totalRecords,
        pageSize: pageSize,
        totalPage: totalPage,
        blockSize: blockSize,
        firstPage: firstPage,
        lastPage: lastPage,
        stNum: stNum,
        sort: 'NO',
        order: 'DESC',
        user: req.session.user
      });

      connection.release();
    });
  });
});

// 이 라우터 파일을 app.js에서 사용할 수 있도록 내보낸다.
module.exports = router;