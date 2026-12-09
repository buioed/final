$(document).ready(function () {
  // ============================================================
  // 0. 기본 값
  // ============================================================

  // 친구 4명 소개 (이름 · 한글 이름 · 발견 장소 · 설명 · 소개창 배경색)
  let friendInfo = {
    float: {
      name: "FLOAT",
      ko: "둥실이",
      home: "빌딩과 빌딩 사이, 바람이 지나가는 곳",
      text: "몸보다 호기심이 큰 주황색 친구. 바람을 타고 두둥실 떠다니다가, 누가 부르면 안테나부터 쫑긋 세워요.",
      color: "#efbada",
    },
    noodle: {
      name: "NOODLE",
      ko: "누들",
      home: "횡단보도 끝과 끝",
      text: "한 걸음이면 골목 하나를 건너는 길쭉한 친구. 긴 팔다리를 접고 숨으려 하지만, 늘 꼬리 끝이 들키고 말아요.",
      color: "#b8dfe2",
    },
    ufo: {
      name: "ORBI",
      ko: "오비",
      home: "옥상 위 3미터",
      text: "작은 비행접시를 타고 온 고양이 탐험가. 지구의 간판이 전부 자기에게 보내는 인사라고 생각해요.",
      color: "#e4b9e8",
    },
    star: {
      name: "SPARK",
      ko: "스파크",
      home: "보도블록 틈 사이",
      text: "도시에서 가장 작은 장난꾸러기. 발소리가 들리면 별똥별처럼 튀어 올라 다른 틈으로 쏙 숨어요.",
      color: "#5743ff",
    },
  };

  let scale = 1; // 포스터가 줄어든 비율 (1 = 원래 크기)
  let busy = 1; // 1 = 토끼 손이 움직이는 중 (다른 클릭 무시) → 토끼가 자리 잡기 전까지는 1
  let current = ""; // 지금 잡혀 있는 친구 이름
  let collected = []; // 전시장에 걸린 친구들
  let paused = 0; // 1 = 움직임 멈춤

  // 위치는 전부 포스터 원래 크기(1512 × 982) 기준
  // 어깨 · 손 자리는 토끼가 고개를 내밀고 자리 잡은 뒤(4.5초) 토끼 그림에서 직접 읽어 옴
  let shoulder = { x: 0, y: 0 }; // 지금 쓰는 어깨 (팔이 시작되는 곳)
  let rightShoulder = { x: 0, y: 0 }; // 오른쪽 어깨
  let leftShoulder = { x: 0, y: 0 }; // 왼쪽 어깨
  let side = "right"; // 지금 쓰는 팔 (right / left)
  let resting = { x: 0, y: 0, angle: 35 }; // 손이 쉬는 자리
  let pose = resting; // 지금 손 위치
  let held = null; // 지금 손에 집혀 있는 친구 (없으면 null)
  let heldScale = 1; // 집힌 친구 크기 (문으로 갈수록 작아짐)
  let aiming = 0; // 1 = 토끼 눈동자가 손(잡는 친구)을 따라봄
  let faceCenter = { x: 0, y: 0 }; // 토끼 두 눈 가운데

  // 숨은 친구에게 마우스·키보드 초점을 주면, 건물 위로 전체 모습과 소개를 미리 보여 줌.
  let $friendPreview = $('<aside class="friend-hover-preview" id="friend-hover-preview" role="tooltip" hidden><span class="preview-en"></span><strong class="preview-name"></strong><p class="preview-home"></p><p class="preview-description"></p><span class="preview-action">클릭하면 토끼가 데려가요 ↗</span></aside>').appendTo(".poster");
  function hideFriendPreview() {
    $(".friend").removeClass("is-preview").removeAttr("aria-describedby");
    $friendPreview.prop("hidden", true);
  }
  $(".friend").on("mouseenter focusin", function () {
    if (busy || signalPhase !== "red" || !redReady || this.disabled || $(this).hasClass("is-collected")) return;
    hideFriendPreview();
    let $friend = $(this), info = friendInfo[$friend.data("friend")];
    $friend.addClass("is-preview").attr("aria-describedby", "friend-hover-preview");
    $friendPreview.find(".preview-en").text(info.name);
    $friendPreview.find(".preview-name").text(info.ko);
    $friendPreview.find(".preview-home").text(info.home);
    $friendPreview.find(".preview-description").text(info.text);
    let box = posterBox($friend), width = 280;
    let left = box.left + box.width + 18;
    if (left + width > posterW - 40) left = box.left - width - 18;
    let top = Math.max(64, Math.min(610, box.top + box.height / 2 - 96));
    $friendPreview.css({left: Math.max(32, Math.min(posterW - width - 32, left)) + "px", top: top + "px"}).prop("hidden", false);
  }).on("mouseleave focusout", hideFriendPreview);
  $(window).on("resize", hideFriendPreview);

  // ============================================================
  // 1. 화면 크기 맞추기
  //    MacBook Pro 14 (1512 × 982) 기준
  //    크롬 창이 그보다 작으면(주소창 · 탭) 포스터 전체를 같은 비율로 줄임
  // ============================================================
  // 위치는 전부 "전체 화면(1512 × 982)일 때" 기준 좌표로 적고,
  // 창이 더 넓으면(크롬 창 모드) 포스터 가로를 창 끝까지 늘림 → 글씨는 양 끝에, 사진은 같은 비율로 커짐
  let posterW = 1512; // 포스터 실제 가로 (창이 넓으면 1512보다 커짐)

  // 사진 속 건물 모서리 (전체 화면 기준 좌표) : 친구들은 이 건물들 뒤에 숨음
  // 왼쪽 흰 건물의 오른쪽 모서리 (위 → 아래) : 아래쪽은 1층 기둥 모서리(빨간 선)까지
  let leftBuilding = [[380, 0], [362, 150], [342, 300], [322, 430], [306, 540], [290, 620], [279, 680], [271, 755], [268, 800], [268, 982]];
  // 오른쪽 : 발코니 건물 왼쪽 모서리(빨간 선) + 낮은 유리 건물의 사선 지붕(빨간 선)
  // 오비 높이에서는 모서리를 아래로 갈수록 조금 오른쪽으로 열어, 덧칠한 폭만큼 더 드러냄.
  let rightBuilding = [[1013, 0], [1105, 0], [1105, 345], [1300, 150], [1450, 0], [9999, 0], [9999, 982], [1020, 982], [1008, 640], [1002, 540], [1006, 500], [1023, 465], [1013, 350]];
  // 친구들 숨는 자리 (그림 왼쪽 위 기준) : 건물 모서리 / 지붕 뒤에서 몸 일부만 살짝 보임
  let hideSpots = {
    noodle: [957, 480], // 발코니 건물 왼쪽 모서리 뒤 (거리 높이)
    ufo: [970, 370], // 발코니 건물 왼쪽 모서리 뒤 (높은 곳)
    float: [1195, 176], // 낮은 유리 건물 사선 지붕 뒤 (머리만 빼꼼)
    star: [224, 676], // 왼쪽 흰 건물 1층 기둥 뒤 : 몸 반만 빼꼼
  };

  function resizePoster() {
    scale = Math.min(window.innerWidth / 1512, window.innerHeight / 982, 1);
    posterW = Math.max(1512, window.innerWidth / scale);
    $(".poster-shell").css("width", posterW * scale + "px");
    $(".poster-shell").css("height", 982 * scale + "px");
    $(".poster").css("width", posterW + "px");
    $(".poster").css("transform", "scale(" + scale + ")");
    $("body").css("--s", scale); // 포스터 밖 정보 띠 높이도 같은 비율로 (style.css의 body::after)

    // 사진은 포스터 가로에 꽉 차게 → 사진이 커진 비율(k)만큼 건물 모서리 · 숨는 자리도 옮김
    // 기준점 : 가운데 · 정보 띠 바로 위(854px)
    let k = posterW / 1512;
    $(".poster").css("--photo-width", posterW + "px").css("--poster-width", posterW + "px");
    function px(x) { return Math.min(posterW, posterW / 2 + (x - 756) * k); }
    function py(y) { return 854 + (y - 854) * k; }
    function polygon(points) {
      return "polygon(" + points.map(function (pt) { return px(pt[0]) + "px " + py(pt[1]) + "px"; }).join(",") + ")";
    }
    $(".foreground").css("clip-path", polygon([[0, -200]].concat(leftBuilding).concat([[0, 1100]])));
    $(".foreground-right").css("clip-path", polygon(rightBuilding));
    $(".reach").attr("viewBox", "0 0 " + posterW + " 982").css("width", posterW + "px");
    $(".poster").css("--signal-x", (px(618)-16)+"px").css("--signal-y", (py(458)-12)+"px");
    $(".poster").css("--signal2-x", (px(886)-16)+"px").css("--signal2-y", (py(456)-12)+"px");
    $(".poster").css("--signal3-x", (px(236)-16)+"px").css("--signal3-y", (py(588)-12)+"px");
    $(".poster").css("--signal4-x", (px(1205)-16)+"px").css("--signal4-y", (py(581)-12)+"px");

    Object.keys(hideSpots).forEach(function (name) {
      $(".poster").css("--" + name + "-x", px(hideSpots[name][0]) + "px");
      $(".poster").css("--" + name + "-y", py(hideSpots[name][1]) + "px");
    });
  }

  resizePoster();
  $(window).on("resize", resizePoster);

  // 요소의 화면 위치 → 포스터 원래 크기 기준 위치로 바꿈
  function posterBox(selector) {
    let box = $(selector)[0].getBoundingClientRect();
    let poster = $(".poster")[0].getBoundingClientRect();
    return {
      left: (box.left - poster.left) / scale,
      top: (box.top - poster.top) / scale,
      width: box.width / scale,
      height: box.height / scale,
    };
  }

  // ============================================================
  // 2. 숨바꼭질 시작
  //    0초     토끼 없이 친구들만 거리에 나와 있음
  //    1.1초   아래 정보 띠 위로 토끼 귀 등장 (토끼 움직임은 style.css의 bunny-enter)
  //    1.3초   친구들이 보고 도망쳐서 숨음
  //    2.0초~  토끼가 고개를 내밀고 두리번
  //    4.5초   토끼 자리 잡음 → 손이 정보 띠를 짚고 올라오고, 이때부터 친구를 누를 수 있음
  // ============================================================
  // 신호 장면: 초록불 5초 → 숨기 → 빨간불 동안 정지, 누르면 새 장면 시작.
  let signalPhase = "gather";
  let signalElapsed = 0;
  let signalLastTime = performance.now();
  let redReady = false;
  function setSignalCopy(title, caption) {
    $(".signal-state").text(title);
    $(".signal-caption").text(caption);
  }
  function resetFriendFaces() {
    $(".friend").removeClass("is-upset");
    $(".friend.star img").attr("src", "./assets/star.svg");
    $(".friend.ufo img").attr("src", "./assets/ufo.svg");
  }
  let blinkTurn = 0;
  setInterval(function () {
    if (paused || busy || signalPhase !== "red" || !redReady || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let name = blinkTurn++ % 2 === 0 ? "star" : "ufo";
    let $friend = $(".friend." + name);
    if ($friend.hasClass("is-collected") || $friend.hasClass("is-caught")) return;
    $friend.find("img").attr("src", "./assets/" + name + "-blink.svg");
    setTimeout(function () {
      if (signalPhase === "red" && !$friend.hasClass("is-caught") && !$friend.hasClass("is-upset"))
        $friend.find("img").attr("src", "./assets/" + name + ".svg");
    }, 150);
  }, 2800);
  function startGatherRound() {
    hideFriendPreview();
    signalPhase = "gather"; signalElapsed = 0; redReady = false;
    busy = 1; current = ""; collected = []; held = null; aiming = 0; side = "right";
    $(".poster").removeClass("signal-green signal-red green-hiding fled red-locked bunny-ready arm-active").addClass("signal-gather");
    $(".bunny").removeClass("is-reaching-left is-aiming face-surprised face-focus face-happy").css({"--aim-x":"0px","--aim-y":"0px"});
    $(".friend").removeClass("is-collected is-caught is-away").css("translate", "").prop("disabled", true);
    $(".friend .motion").attr("style", "");
    $(".mini-gallery").removeClass("is-open is-entering is-zoom is-knock");
    $(".mini-frame").removeClass("is-filled");
    $(".interaction-hint").css("opacity", "");
    resetFriendFaces();
    $(".traffic-control").prop("disabled",false).attr("aria-label","초록불 켜기");
    setSignalCopy("친구들 집합!", "곧 초록불 · 친구들이 모여 기다려요");
    $(".signal-announcement").text("친구들이 모여 초록불을 기다립니다.");
  }
  function startGreenPhase() {
    signalPhase="hiding"; signalElapsed=0;
    $(".friend.star img").attr("src", "./assets/star-flight.svg");
    $(".friend.ufo img").attr("src", "./assets/ufo-flight.svg");
    // 집합 위치에서 숨는 위치까지 한 번에 이동. 중간 출발점이나 대기 구간 없음.
    $(".poster").removeClass("signal-gather").addClass("signal-green fled green-hiding");
    $(".traffic-control").prop("disabled",true);
    setSignalCopy("초록불 · 바로 숨어!", "친구들이 모인 자리에서 곧바로 숨는 중");
    $(".signal-announcement").text("초록불! 친구들이 모인 자리에서 바로 숨습니다.");
  }
  function startRedRound() {
    if (signalPhase !== "hiding") return;
    signalPhase = "red"; signalElapsed = 0;
    $(".friend.ufo img").attr("src", "./assets/ufo.svg");
    $(".friend.star img").attr("src", "./assets/star.svg");
    $(".poster").removeClass("signal-green green-hiding").addClass("signal-red fled red-locked");
    $(".traffic-control").prop("disabled",true);
    setSignalCopy("빨간불 · 꼼짝 마!", "모두 숨었어요 · 이제 토끼가 나타나요");
    $(".signal-announcement").text("친구들이 모두 숨었습니다. 빨간불이 켜지고 토끼가 나타납니다.");
  }
  function readyRabbit() {
    let r=posterBox(".bunny-shoulder"), l=posterBox(".bunny-shoulder-left");
    rightShoulder={x:r.left,y:r.top}; leftShoulder={x:l.left,y:l.top}; shoulder=rightShoulder;
    let el=posterBox(".eye-l"), er=posterBox(".eye-r");
    faceCenter={x:(el.left+el.width/2+er.left+er.width/2)/2,y:(el.top+el.height/2+er.top+er.height/2)/2};
    resting={x:shoulder.x+70,y:shoulder.y-50,angle:15}; drawArm(resting);
    $(".poster").addClass("bunny-ready"); busy=0; redReady=true;
    $(".friend").not(".is-collected").prop("disabled",false);
    $(".traffic-control").prop("disabled",false).attr("aria-label","처음부터 다시 시작");
    setSignalCopy("빨간불 · 꼼짝 마!", "멈춘 친구를 눌러보세요 · 신호를 누르면 다시 시작");
    $(".signal-announcement").text("친구들이 멈췄어요. 친구를 눌러보거나 신호등을 눌러 다시 시작하세요.");
  }
  $(".traffic-control").on("click",function(){
    if(signalPhase === "gather") startGreenPhase();
    else if(busy === 0 && !$("dialog[open]").length) startGatherRound();
  });
  startGatherRound();
  setInterval(function(){
    let now=performance.now(), dt=Math.min(now-signalLastTime,250); signalLastTime=now;
    if(paused) return;
    signalElapsed+=dt;
    if(signalPhase === "gather") {
      let left=Math.max(0,Math.ceil((2500-signalElapsed)/1000));
      setSignalCopy("친구들 집합!", left+"초 뒤 초록불 · 누르면 바로 출발");
      if(signalElapsed>=2500) startGreenPhase();
    } else if(signalPhase === "hiding") {
      if(signalElapsed>=2400) startRedRound();
    } else {
      if(signalElapsed>=3800 && !redReady) readyRabbit();
    }
  },100);

  // ============================================================
  // 3. 토끼 팔 그리기
  //    어깨는 토끼 몸에 고정, 손목만 목표로 움직임
  //    손목 바로 앞 곡선을 손가락 방향과 맞춰서 손목이 꺾이지 않게 함
  // ============================================================

  // 손 각도 → 손가락이 향하는 방향 (0도 = 위, 90도 = 오른쪽)
  function fingerDir(angle) {
    let r = (angle * Math.PI) / 180;
    return { x: Math.sin(r), y: -Math.cos(r) };
  }

  // 어깨에서 point를 바라보는 각도
  function angleTo(point) {
    return (Math.atan2(point.x - shoulder.x, -(point.y - shoulder.y)) * 180) / Math.PI;
  }

  // 손(p = 손목 위치 x, y + 각도)에 맞춰 팔 곡선과 손 그림을 그림
  function drawArm(p) {
    pose = p;
    let dx = p.x - shoulder.x;
    let dy = p.y - shoulder.y;
    let f = fingerDir(p.angle);
    let armDistance = Math.hypot(dx, dy);
    let reach = Math.min(80, armDistance * 0.22);
    // 몸 가까이에서는 통통한 짧은 팔, 멀리 뻗어도 가늘어지지 않는 말랑한 팔.
    let armWidth = 68 - Math.min(armDistance / 450, 1) * 12;
    $(".reach").css("--bunny-arm-width", armWidth + "px");

    // 곡선 조절점 : c1 = 어깨에서 살짝 아래로 처짐, c2 = 손목 앞에서 손가락 방향으로 쭉
    let c1 = { x: shoulder.x + dx * 0.35, y: shoulder.y + dy * 0.35 + 14 };

    // 왼팔로 오른쪽(팝업창)까지 갈 때는 얼굴을 가리지 않게 머리 위로 크게 둘러서 감
    // 손이 오른쪽으로 갈수록(k : 0 → 1) 조절점을 조금씩 위로 올려서 팔 모양이 툭 바뀌지 않게
    if (side == "left") {
      let k = Math.min(Math.max((p.x - shoulder.x - 150) / 250, 0), 1);
      let high = { x: shoulder.x + dx * 0.15, y: Math.min(shoulder.y, p.y) - 260 };
      c1 = { x: c1.x + (high.x - c1.x) * k, y: c1.y + (high.y - c1.y) * k };
    }
    let c2 = { x: p.x - f.x * reach, y: p.y - f.y * reach };

    let d = "M " + shoulder.x + " " + shoulder.y + " C " + c1.x + " " + c1.y + ", " + c2.x + " " + c2.y + ", " + p.x + " " + p.y;
    let light =
      "M " + (shoulder.x + 8) + " " + (shoulder.y + 12) +
      " C " + (c1.x + 8) + " " + (c1.y + 10) + ", " + (c2.x - 5) + " " + (c2.y + 5) + ", " + (p.x - 6) + " " + (p.y + 6);

    $("#arm, #arm-shadow").attr("d", d);
    $("#arm-highlight").attr("d", light);

    // 손 그림 : 손목(손 그림 아래쪽 90%)이 p에 오도록
    $(".hand").css("left", p.x - 48 + "px");
    $(".hand").css("top", p.y - 105.5 + "px");
    $(".hand").css("transform", "rotate(" + p.angle + "deg)");

    // 잡는 중이면 토끼 눈동자가 손을 따라봄
    if (aiming == 1) {
      lookAt(p);
    }

    // 집힌 친구가 있으면 머리가 손끝(손목에서 80px)에 딱 붙어 있게 같이 옮김
    if (held != null) {
      followHand({ x: p.x + f.x * 80, y: p.y + f.y * 80 });
    }
  }

  // ------------------------------------------------------------
  // 토끼 표정 : name = surprised(발견) / focus(집중) / happy(웃음) / ""(평소)
  // ------------------------------------------------------------
  function setFace(name) {
    $(".bunny").removeClass("face-surprised face-focus face-happy");
    if (name != "") {
      $(".bunny").addClass("face-" + name);
    }
  }

  // 눈동자가 point 쪽을 보게 (눈 안에서 최대 12만큼 움직임)
  // 토끼 얼굴이 28도 기울어 있어서 그만큼 돌려서 계산
  function lookAt(point) {
    let dx = point.x - faceCenter.x;
    let dy = point.y - faceCenter.y;
    let len = Math.hypot(dx, dy) || 1;
    let r = (10 * Math.PI) / 180;
    let x = ((dx * Math.cos(r) - dy * Math.sin(r)) / len) * 12;
    let y = ((dx * Math.sin(r) + dy * Math.cos(r)) / len) * 12;
    $(".bunny").css("--aim-x", x + "px");
    $(".bunny").css("--aim-y", y + "px");
  }

  // ------------------------------------------------------------
  // 집힌 친구가 손에서 떨어지지 않게 하기
  // 친구 그림은 기울어져 있어서(rotate) 화면에서 움직인 만큼 그대로 옮기면 어긋남
  // → 친구 기울기만큼 거꾸로 돌려서 계산 (회전 공식 : cos · sin)
  // ------------------------------------------------------------
  function grabInfo($friend) {
    let btn = $friend[0];
    let motion = $friend.find(".motion")[0];

    // 친구 기울기 (라디안)
    let m = new DOMMatrix(getComputedStyle(btn).transform);
    let th = Math.atan2(m.b, m.a);
    let cos = Math.cos(th);
    let sin = Math.sin(th);

    // 친구 가운데 (기울어도 가운데는 그대로)
    let box = posterBox($friend);
    let center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

    // 친구 그림 안에서 : 움직임 기준점 = 발 쪽(위에서 80%), 머리 = 위에서 22%
    let h = motion.offsetHeight;
    let origin = { x: center.x - sin * 0.3 * h, y: center.y + cos * 0.3 * h };
    let toHead = -0.58 * h; // 기준점 → 머리 (그림 안에서 위쪽으로 0.58h)

    return { motion: motion, cos: cos, sin: sin, origin: origin, toHead: toHead };
  }

  // 크기가 s일 때 친구 머리가 화면 어디에 있는지 (기준점이 point에 있을 때)
  function headAt(info, point, s) {
    return { x: point.x - info.sin * info.toHead * s, y: point.y + info.cos * info.toHead * s };
  }

  // 머리를 target(손끝)에 두려면 친구를 얼마나 옮겨야 하는지 계산해서 적용
  function followHand(target) {
    let i = held;
    // 기준점이 가야 할 곳 = 손끝 - 머리까지 거리
    let head = headAt(i, { x: 0, y: 0 }, heldScale);
    let dx = target.x - head.x - i.origin.x;
    let dy = target.y - head.y - i.origin.y;
    // 친구 기울기만큼 거꾸로 돌려서 그림 안쪽 기준으로
    let tx = i.cos * dx + i.sin * dy;
    let ty = -i.sin * dx + i.cos * dy;

    i.motion.style.translate = tx + "px " + ty + "px";
    i.motion.style.scale = heldScale;
  }

  // 손을 to 위치까지 time(밀리초) 동안 부드럽게 옮김
  // requestAnimationFrame : 화면이 그려질 때마다(1초에 약 60번) 조금씩 그림
  // scaleTo : 집힌 친구 크기도 같이 바꿀 때 (없으면 그대로)
  function moveArm(to, time, scaleTo) {
    let from = pose;
    let scaleFrom = heldScale;
    if (scaleTo == undefined) {
      scaleTo = heldScale;
    }
    let turn = to.angle - from.angle;

    // 손이 한 바퀴 빙 돌지 않게 가까운 쪽으로만 회전
    if (turn > 180) turn = turn - 360;
    if (turn < -180) turn = turn + 360;

    let start = performance.now();

    function frame(now) {
      let t = Math.min((now - start) / time, 1);
      // 천천히 → 빠르게 → 천천히 (ease-in-out)
      let e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      heldScale = scaleFrom + (scaleTo - scaleFrom) * e;

      drawArm({
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e,
        angle: from.angle + turn * e,
      });

      if (t < 1) {
        requestAnimationFrame(frame);
      }
    }

    requestAnimationFrame(frame);
  }

  // 팔 바꾸기 : 쓰던 팔은 정보 띠 아래로 쏙 내리고(0.3초) → 다른 팔을 그 아래에서 준비
  // 같은 팔이면 바로 다음 일(done)을 함
  function useArm(newSide, done) {
    if (newSide == side) {
      done();
      return;
    }
    moveArm({ x: shoulder.x, y: shoulder.y + 70, angle: pose.angle }, 300);

    setTimeout(function () {
      side = newSide;
      $(".bunny").toggleClass("is-reaching-left", newSide == "left");
      shoulder = newSide == "left" ? leftShoulder : rightShoulder;
      drawArm({ x: shoulder.x, y: shoulder.y + 70, angle: 0 });
      done();
    }, 300);
  }

  // ============================================================
  // 4. 친구 잡기 (뽑기 집게처럼) → 작은 전시장 팝업창 문 안으로
  //    (토끼 얼굴보다 왼쪽에 숨은 친구는 왼팔, 나머지는 오른팔로 잡음)
  //    0초      손을 펴고 친구 머리 위로 (0.8초)        토끼 표정 : 발견! (눈 커짐 · 들썩)
  //    0.8초    쑥 내려감 (0.25초)                      토끼 표정 : 집중 (눈 가늘게) ─┐
  //    1.05초   꽉 집음 (0.15초 멈춤)                                                   │ 2.25초 동안
  //    1.2초    들어 올리기 (0.65초)                                                    │ 계속 집중
  //    1.85초   팝업창 열림 (0.35초)                                                    │
  //    2.2초    문 위까지 데려가기 (0.85초)                                           ─┘
  //    3.05초   집게를 펴면 문 안으로 쏙 (0.45초)       토끼 표정 : 웃음 (^ ^)
  //    3.5초    팝업창 확대 (0.4초)
  //    3.9초    캐릭터 소개창                           토끼 표정 : 평소
  // ============================================================
  $(".friend").on("click", function () {
    if (busy == 1) {
      return;
    }
    hideFriendPreview();
    busy = 1;
    $(".poster").addClass("arm-active");
    $(".traffic-control").prop("disabled",true);

    let $friend = $(this);
    current = $friend.data("friend");

    // 다른 친구들은 흐리게, 잡힌 친구는 건물 앞으로
    $(".friend").prop("disabled", true);
    $(".friend").not($friend).addClass("is-away");
    $friend.addClass("is-caught");
    // 마우스를 올려서 살짝 나와 있던 자리 그대로 멈춤 (마우스를 떼도 움직이지 않게)
    $friend.css("translate", getComputedStyle(this).translate);
    $(".interaction-hint").css("opacity", 0);

    // 친구가 토끼 얼굴보다 왼쪽에 있으면 왼팔로
    let box = posterBox($friend);

    // 토끼 표정 ① 발견! : 눈이 커지고 친구 쪽을 봄
    setFace("surprised");
    $(".bunny").addClass("is-aiming");
    lookAt({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    let newSide = box.left + box.width / 2 < rightShoulder.x - 200 ? "left" : "right";

    useArm(newSide, function () {
      // 뽑기 집게처럼 : 손가락이 아래를 보게(180도) 친구 머리 위에서 내려와 집음
      // 손끝(손목에서 80px)이 친구 머리에 닿게 손목 위치를 정함
      let info = grabInfo($friend);
      let head = headAt(info, info.origin, 1);
      let grab = { x: head.x, y: head.y - 80, angle: 180 };

      // ① 손을 펴고 머리 위로 (0.8초)
      $(".hand").attr("src", "./assets/hand.svg");
      moveArm({ x: grab.x, y: grab.y - 70, angle: 180 }, 800);

      // ② 쑥 내려가서 (0.25초) + 토끼 표정 ② 집중
      setTimeout(function () {
        aiming = 1;
        setFace("focus");
        moveArm(grab, 250);
      }, 800);

      // ③ 꽉 집음 → 이때부터 친구가 손을 따라다님 (0.15초 멈춤)
      setTimeout(function () {
        $(".hand").attr("src", "./assets/hand-grab.svg");
        heldScale = 1;
        held = info;
        $friend.addClass("is-upset");
        if(current === "star") $friend.find("img").attr("src","./assets/star-sad.svg");
      }, 1050);

      // ④ 들어 올리기 (0.65초) : 토끼는 계속 집중
      setTimeout(function () {
        moveArm({ x: grab.x, y: grab.y - 105, angle: 180 }, 650);
      }, 1200);

      // ⑤ 팝업창 열림
      setTimeout(function () {
        $(".mini-gallery").addClass("is-open");
      }, 1850);

      // ⑥ 문 위까지 데려가기 (0.85초) : 친구 발 쪽이 문 안에 오도록, 크기는 0.45배로
      setTimeout(function () {
        let door = posterBox(".mini-door");
        let doorPoint = { x: door.left + door.width / 2, y: door.top + door.height * 0.8 };
        let doorHead = headAt(info, doorPoint, 0.45);
        let drop = { x: doorHead.x, y: doorHead.y - 80, angle: 180 };
        moveArm(drop, 850, 0.45);

        // ⑦ 집게를 펴면 → 친구는 문 안으로 쏙 (0.45초), 문에 불이 켜짐 → 손은 위로
        setTimeout(function () {
          held = null;
          // 토끼 표정 ③ 웃음 (^ ^) : 문에 넣는 순간 → 눈동자는 다시 두리번
          setFace("happy");
          aiming = 0;
          $(".bunny").removeClass("is-aiming");
          $(".hand").attr("src", "./assets/hand.svg");
          info.motion.style.transition = "scale 0.45s ease-in, opacity 0.45s ease-in";
          info.motion.style.scale = 0.08;
          info.motion.style.opacity = 0;
          $(".mini-gallery").addClass("is-entering");
          moveArm({ x: drop.x, y: drop.y - 70, angle: 180 }, 450);
        }, 850);
      }, 2200);

      // ⑧ 팝업창이 커지면서 사라짐
      setTimeout(function () {
        $(".mini-gallery").addClass("is-zoom");
      }, 3500);

      // ⑨ 캐릭터 소개창 열기 + 토끼 표정은 평소로
      setTimeout(function () {
        setFace("");
        openProfile(current);
      }, 3900);
    });
  });

  // 소개창에 친구 정보 채우고 열기
  function openProfile(name) {
    let info = friendInfo[name];
    $(".friend-name").text(info.name);
    $(".korean-name").text(info.ko);
    $(".friend-description").text(info.text);
    $(".friend-home").text(info.home);
    $(".friend-portrait").attr("src", "./assets/" + name + (name === "ufo" ? "" : "-sad") + ".svg");
    $(".dialog-art").css("background-color", info.color);
    $(".friend-dialog")[0].showModal();
  }

  // ============================================================
  // 5. 소개창을 닫으면 → 친구는 거리로 돌아가지 않고 작은 전시장 벽에 걸림
  // ============================================================
  $(".friend-dialog .close, .release-button").on("click", function () {
    $(".friend-dialog")[0].close();
  });

  // 닫는 방법(× · 버튼 · ESC · 바깥 클릭)과 상관없이 닫히면 실행
  $(".friend-dialog").on("close", function () {
    if (current == "") {
      return;
    }

    let $friend = $(".friend." + current);
    collected.push(current);

    // 거리에서는 사라지고, 팝업창 액자에 그림이 걸림
    $friend.removeClass("is-caught is-upset");
    if(current === "star") $friend.find("img").attr("src","./assets/star.svg");
    $friend.find(".motion").attr("style", ""); // 손에 맞춰 옮겼던 위치 · 크기 지우기
    $friend.css("translate", "");
    $friend.addClass("is-collected");
    $(".mini-gallery").removeClass("is-entering is-zoom");
    $(".frame-" + current).addClass("is-filled");
    $(".friend").removeClass("is-away");
    $(".hand").attr("src", "./assets/hand.svg");
    current = "";

    // 네 친구를 다 모으면 → 전시장으로 장면 전환 (오른팔로)
    if (collected.length == 4) {
      useArm("right", openHall);
      return;
    }

    // 아직 남았으면 오른팔로 바꾸고 손을 창틀 위 원래 자리로
    useArm("right", function () {
      moveArm(resting, 600);
      setTimeout(function () {
        $(".friend").not(".is-collected").prop("disabled", false);
        $(".interaction-hint").css("opacity", 1);
        busy = 0;
      $(".poster").removeClass("arm-active");
      $(".traffic-control").prop("disabled",false);
      }, 600);
    });
  });

  // ============================================================
  // 6. 장면 전환 : 거리 → 전시장 안 (약 3초)
  //    0초      토끼 손이 팝업창 지붕으로 (0.75초)
  //    0.75초   손을 대면 팝업창이 두근 (0.6초)
  //    1.35초   팝업창 자리에서 화면 가득 펼쳐짐 (0.8초)
  //    이후     제목 → 액자 4개 → 인사 → 손 · 버튼 (style.css)
  // ============================================================
  function openHall() {
    $(".poster").addClass("arm-active");
    $(".traffic-control").prop("disabled",true);
    let win = posterBox(".mini-gallery");

    // ① 손이 팝업창 제목줄 위로
    let roof = { x: win.left + win.width / 2, y: win.top + 10 };
    let angle = angleTo(roof);
    let f = fingerDir(angle);
    moveArm({ x: roof.x - f.x * 40, y: roof.y - f.y * 40, angle: angle }, 750);

    // ② 두근
    setTimeout(function () {
      $(".hand").attr("src", "./assets/hand-grab.svg");
      $(".mini-gallery").addClass("is-knock");
    }, 750);

    // ③ 팝업창 크기로 잘라 둔 전시장을 화면 가득 펼침
    //    inset(위 오른쪽 아래 왼쪽) : 각 방향에서 얼마나 잘라낼지
    setTimeout(function () {
      let top = win.top;
      let right = posterW - (win.left + win.width);
      let bottom = 982 - (win.top + win.height);
      let left = win.left;

      $(".finale-hall").css("transition", "none");
      $(".finale-hall").css("clip-path", "inset(" + top + "px " + right + "px " + bottom + "px " + left + "px)");
      $(".finale-hall").addClass("is-show");
      $(".finale-hall")[0].getBoundingClientRect(); // 작은 상태를 먼저 그리게 함

      $(".finale-hall").css("transition", "clip-path 0.8s cubic-bezier(0.7, 0, 0.25, 1)");
      $(".finale-hall").css("clip-path", "inset(0px 0px 0px 0px)");
      $(".finale-hall").addClass("is-open");
    }, 1350);

    // ④ 뒤에 있는 거리 장면은 조용히 정리
    setTimeout(function () {
      $(".hand").attr("src", "./assets/hand.svg");
      drawArm(resting);
      $(".mini-gallery").removeClass("is-open is-knock");
      busy = 0;
      $(".poster").removeClass("arm-active");
      $(".traffic-control").prop("disabled",false);
    }, 2150);
  }

  // 다시 거리로 : 전시장이 흐려지며 닫히고, 친구들은 다시 숨은 자리로
  $(".hall-back").on("click", function () {
    $(".finale-hall").css("transition", "opacity 0.5s");
    $(".finale-hall").css("opacity", 0);

    setTimeout(function () {
      $(".finale-hall").removeClass("is-show is-open");
      $(".finale-hall").css("opacity", "");
      $(".finale-hall").css("clip-path", "");

      collected = [];
      $(".mini-frame").removeClass("is-filled");
      $(".friend").removeClass("is-collected");
      $(".friend").prop("disabled", false);
      $(".interaction-hint").css("opacity", 1);
      startGatherRound();
    }, 500);
  });

  // ============================================================
  // 7. 전시 들여다보기
  // ============================================================
  $(".gallery-button").on("click", function () {
    if (busy == 0) {
      let galleryDialog = $(".gallery-dialog")[0];
      galleryDialog.showModal();
      galleryDialog.scrollTop = 0;
    }
  });

  $(".gallery-dialog .close").on("click", function () {
    $(".gallery-dialog")[0].close();
  });

  // 소개창 바깥(어두운 배경)을 누르면 닫힘
  $("dialog").on("click", function (e) {
    let box = this.getBoundingClientRect();
    let outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
    if (e.target == this && outside) {
      this.close();
    }
  });

  // ============================================================
  // 8. 움직임 멈추기 / 켜기
  // ============================================================
  $(".motion-toggle").on("click", function () {
    if (paused == 0) {
      $(".poster").addClass("motion-paused");
      $(this).text("움직임 켜기");
      paused = 1;
    } else {
      $(".poster").removeClass("motion-paused");
      $(this).text("움직임 멈추기");
      paused = 0;
    }
  });

  // 손 그림 바꿀 때 깜빡이지 않게 미리 불러 둠
  new Image().src = "./assets/hand-grab.svg";
});
