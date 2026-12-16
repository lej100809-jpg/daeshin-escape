/* 공개용: 정답·코드는 가려져 있어요. 고칠 때는 app/questions.js 를 고치고 tools/seal.mjs 를 다시 돌리세요. */
window.GAME = {
 "title": "대신고 성과공유회 방탈출",
 "subtitle": "2026 대전대신고등학교 성과공유회",
 "serverUrl": "",
 "recordUrl": "",
 "adminPin": "~24g9o2kknq12c19nz1uqrd",
 "salt": "daeshin-2026",
 "orderMode": "free",
 "routes": {
  "A": [
   "g1",
   "club",
   "contest",
   "g2",
   "read"
  ],
  "B": [
   "g2",
   "read",
   "contest",
   "g1",
   "club"
  ]
 },
 "scoring": {
  "zoneClear": 100,
  "allClear": 100,
  "surprise": 30,
  "hidden": 10,
  "hiddenSet": 50,
  "talk": 20,
  "vote": 5,
  "miniMax": 10,
  "coop": 20
 },
 "surpriseCount": 2,
 "surpriseAt": [
  1,
  3
 ],
 "zones": [
  {
   "id": "g1",
   "name": "1학년존",
   "place": "본관 2~4층 · 1-1 ~ 1-10반 교실",
   "color": "#43A047",
   "story": "1학년 교실들이 테라리움 속 작은 숲으로 변했다. 단서 글자를 모아 숲의 문을 여는 낱말을 완성하라!",
   "lock": {
    "type": "word",
    "words": [
     "테라리움",
     "작은정원",
     "초록생태",
     "유리온실"
    ]
   },
   "pick": 4,
   "pool": [
    {
     "type": "choice",
     "q": "테라리움 포스터 ‘01번’ 칸에는 무엇이 들어갈까요?",
     "where": "1학년 교실 · 테라리움 포스터",
     "options": [
      "완성한 테라리움 사진",
      "역할 분배",
      "참고 문헌",
      "수상 실적"
     ],
     "answer": [
      "~o49pieiearnlmfna3ap9"
     ]
    },
    {
     "type": "text",
     "q": "테라리움 포스터 02번 칸의 제목은?",
     "chosung": true,
     "where": "1학년 교실 · 테라리움 포스터",
     "answer": [
      "~1tmoirmauku2fynnfpx9jw"
     ],
     "cho": "ㅇㄹ"
    },
    {
     "type": "order",
     "q": "테라리움 포스터의 탐구 과정 4단계를 순서대로 누르세요.",
     "where": "1학년 교실 · 테라리움 포스터 03번 칸",
     "items": [
      "관찰·관리",
      "바닥층 쌓기",
      "식물 심기",
      "재료 준비"
     ],
     "ordH": "~13mvzh05xg9r56eogyuyk"
    },
    {
     "type": "ox",
     "q": "테라리움 포스터에는 ‘역할 분배’ 칸이 있다.",
     "where": "1학년 교실 · 테라리움 포스터",
     "answer": [
      "~264fpm4p9flcq9ea81td7"
     ]
    },
    {
     "type": "text",
     "q": "원리 칸의 ‘물의 ○○’. ○○에 들어갈 말은?",
     "chosung": true,
     "where": "1학년 교실 · 테라리움 포스터 02번 칸",
     "answer": [
      "~q0qdd0wyid8ulszezdih"
     ],
     "cho": "ㅅㅎ"
    },
    {
     "type": "text",
     "q": "[예시] 1-3반 개인탐구 포스터 중 ‘한 줄 결론’에 ‘빛’이 들어간 포스터의 주제 첫 단어는?",
     "where": "1-3반 교실 · 개인탐구 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ]
    }
   ],
   "posters": [
    {
     "name": "1-1반 테라리움 포스터",
     "code": "~2f3ngjc6afrfoqbpgj2wu"
    },
    {
     "name": "1-2반 테라리움 포스터",
     "code": "~279x4i198o0dujuu25cld"
    },
    {
     "name": "1-3반 테라리움 포스터",
     "code": "~1jeuhnlw9ji1xes89qrxxj"
    },
    {
     "name": "1-4반 테라리움 포스터",
     "code": "~2admw3iq79528org7ll8og"
    },
    {
     "name": "1-5반 테라리움 포스터",
     "code": "~50ru3l0lex2dcp0p5k5nk"
    },
    {
     "name": "1-6반 테라리움 포스터",
     "code": "~10hppdvqb2k14popzh5xhp"
    },
    {
     "name": "1-7반 테라리움 포스터",
     "code": "~dcph54hi5wsv78ysz6p2"
    },
    {
     "name": "1-8반 테라리움 포스터",
     "code": "~gnjzsu03o81fop8uwdezo"
    },
    {
     "name": "1-9반 테라리움 포스터",
     "code": "~29c1lfkg7ruw9ckycc474"
    },
    {
     "name": "1-10반 테라리움 포스터",
     "code": "~171x922bkl11wh5eyg06au"
    }
   ],
   "booths": [
    {
     "name": "1-1반 부스",
     "code": "~xm7wbem9a8mjhqc3n7gz"
    },
    {
     "name": "1-2반 부스",
     "code": "~157phh4aws71yhm8cz5tzj"
    },
    {
     "name": "1-3반 부스",
     "code": "~1l1u6v4rwln28xj00eswuf"
    },
    {
     "name": "1-4반 부스",
     "code": "~pz7xo2rk7v133rdsoi39p"
    },
    {
     "name": "1-5반 부스",
     "code": "~2qiyiwzpgexy0tzvl6g9"
    },
    {
     "name": "1-6반 부스",
     "code": "~1mp4b99327k1tmlei0erp1"
    },
    {
     "name": "1-7반 부스",
     "code": "~w3nmgwp6xi17azioe5nq3"
    },
    {
     "name": "1-8반 부스",
     "code": "~1ntfo2qw95f23g4szo9sek"
    },
    {
     "name": "1-9반 부스",
     "code": "~1i1f733cvpr19vbwldpot5"
    },
    {
     "name": "1-10반 부스",
     "code": "~1bjhfylcfv2f3g1hhvgig"
    }
   ],
   "surprise": [
    {
     "type": "text",
     "q": "아무 1학년 교실로 달려가 테라리움 포스터 05번 칸의 제목을 찾아라!",
     "where": "1학년 교실 · 테라리움 포스터",
     "answer": [
      "~19y8jsj01mqwx6euyfg6s"
     ],
     "seconds": 180
    },
    {
     "type": "choice",
     "q": "테라리움 포스터 ‘층의 역할’에 나오는 재료가 아닌 것은?",
     "where": "1학년 교실 · 테라리움 포스터 02번 칸",
     "options": [
      "자갈",
      "숯",
      "흙",
      "모래"
     ],
     "answer": [
      "~1nql9nxtgnqvau76ib2bu"
     ],
     "seconds": 150
    },
    {
     "type": "text",
     "q": "[예시] 1-7반 테라리움에 심은 식물 이름은?",
     "where": "1-7반 교실",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "seconds": 180
    }
   ],
   "mini": {
    "type": "memory",
    "pairs": [
     [
      "테라리움",
      "유리 속 작은 생태계"
     ],
     [
      "광합성",
      "빛으로 양분 만들기"
     ],
     [
      "응결",
      "수증기가 물방울로"
     ],
     [
      "숯",
      "냄새·곰팡이 줄이기"
     ]
    ]
   }
  },
  {
   "id": "g2",
   "name": "2학년존",
   "place": "본관 2~4층 · 2-1 ~ 2-10반 교실 (ETA 결과 공유)",
   "color": "#3D7DD8",
   "story": "2학년 교실은 ETA 연구소. 증거(Evidence)가 가리키는 방향(Action)을 따라가야 문이 열린다!",
   "lock": {
    "type": "arrow"
   },
   "pick": 3,
   "event": {
    "size": 2,
    "title": "짝 미션 · 둘이 하나",
    "text": "2학년 교실에서 짝을 찾으세요. 나와 조각 번호가 다른 친구와 화면을 맞대고, ① + ② 순서로 이어 붙이면 4자리 숫자가 됩니다.",
    "pieces": [
     "47",
     "29"
    ]
   },
   "pool": [
    {
     "type": "text",
     "q": "ETA는 Evidence To ○○○○○○의 약자. 빈칸의 영어 단어는?",
     "where": "2학년 교실 · ETA 포스터",
     "answer": [
      "~gai9ebfy271ywhz434ftz"
     ]
    },
    {
     "type": "choice",
     "q": "ETA 포스터의 두 트랙은 ‘R&E 트랙’과 무엇일까요?",
     "where": "2학년 교실 · ETA 포스터 머리 부분",
     "options": [
      "Policy 설계 트랙",
      "메이커 트랙",
      "독서 토론 트랙",
      "진로 탐색 트랙"
     ],
     "answer": [
      "~y7e2yo5zml2d7xc4n0eo0"
     ]
    },
    {
     "type": "order",
     "q": "ETA 탐구 과정 중 네 단계를 순서대로 누르세요.",
     "where": "2학년 교실 · ETA 포스터 02번 칸",
     "items": [
      "데이터 분석",
      "실험·측정",
      "제작",
      "질문·재료 준비"
     ],
     "ordH": "~2c19og6ofgh212x89exlqb"
    },
    {
     "type": "ox",
     "q": "ETA 포스터 그래프에는 축 이름·단위·출처를 표시해야 한다.",
     "where": "2학년 교실 · ETA 포스터 시각화 칸",
     "answer": [
      "~264fpm4p9flcq9ea81td7"
     ]
    },
    {
     "type": "number",
     "q": "ETA 포스터 ‘탐구의 과정’은 몇 단계로 되어 있나요?",
     "where": "2학년 교실 · ETA 포스터 02번 칸",
     "answer": [
      "~qbo1mq608c19xxtj4jgz3"
     ]
    },
    {
     "type": "text",
     "q": "[예시] 2-5반 ETA 포스터 중 곤충 수를 센 조의 팀명은?",
     "where": "2-5반 교실 · ETA 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ]
    }
   ],
   "posters": [
    {
     "name": "2-1반 ETA 포스터",
     "code": "~lm340pmx3g2711rdqh8tz"
    },
    {
     "name": "2-2반 ETA 포스터",
     "code": "~j7p8kj3oekoakfxn50eu"
    },
    {
     "name": "2-3반 ETA 포스터",
     "code": "~1itj1s8nz2yglk9fies82"
    },
    {
     "name": "2-4반 ETA 포스터",
     "code": "~2b3xiaducpka0574mraum"
    },
    {
     "name": "2-5반 ETA 포스터",
     "code": "~1sqo20ijlwqaahto94ull"
    },
    {
     "name": "2-6반 ETA 포스터",
     "code": "~1witgz9yfhcpfce6u1a0d"
    },
    {
     "name": "2-7반 ETA 포스터",
     "code": "~zow3211cjo1fezlue6sqg"
    },
    {
     "name": "2-8반 ETA 포스터",
     "code": "~136cnkznlts2fr3kuqsvx7"
    },
    {
     "name": "2-9반 ETA 포스터",
     "code": "~dfmgc3wsmf24mwwfjaz2s"
    },
    {
     "name": "2-10반 ETA 포스터",
     "code": "~1x77bcdfjw5dsj9rkjxl8"
    }
   ],
   "booths": [
    {
     "name": "2-1반 ETA 발표",
     "code": "~2919206nsobs0hl2i61id"
    },
    {
     "name": "2-2반 ETA 발표",
     "code": "~24ivj2n1pt923r9iult7eq"
    },
    {
     "name": "2-3반 ETA 발표",
     "code": "~13kd4dn0inx21kvz8jxbr9"
    },
    {
     "name": "2-4반 ETA 발표",
     "code": "~1o5oi9dea3l13a7fgy6imz"
    },
    {
     "name": "2-5반 ETA 발표",
     "code": "~1gkk50iqe1yaehgefk43h"
    },
    {
     "name": "2-6반 ETA 발표",
     "code": "~26qwmdsc21m1w3s8me1fm8"
    },
    {
     "name": "2-7반 ETA 발표",
     "code": "~1tsmeyezjy2338gw953qi"
    },
    {
     "name": "2-8반 ETA 발표",
     "code": "~zp14o5qjqzpc7770yzn"
    },
    {
     "name": "2-9반 ETA 발표",
     "code": "~25xmykp5p85ns4wbhr8qq"
    },
    {
     "name": "2-10반 ETA 발표",
     "code": "~1enzujixuby2cssj31erw7"
    }
   ],
   "surprise": [
    {
     "type": "choice",
     "q": "ETA 포스터 그래프에 꼭 표시해야 하는 것이 아닌 것은?",
     "where": "2학년 교실 · ETA 포스터",
     "options": [
      "축 이름",
      "단위",
      "출처",
      "그래프 색깔"
     ],
     "answer": [
      "~gwdssllrvu2dk15km3t19"
     ],
     "seconds": 150
    },
    {
     "type": "text",
     "q": "ETA 포스터 탐구 과정의 마지막 단계 이름은? (○○·보완)",
     "chosung": true,
     "where": "2학년 교실 · ETA 포스터 02번 칸",
     "answer": [
      "~1n3f4lgsr2071auo3i314"
     ],
     "seconds": 180,
     "cho": "ㄱㄹ"
    },
    {
     "type": "text",
     "q": "[예시] 2-2반 부스 발표를 듣고, 그 조가 측정한 것을 써라!",
     "where": "2-2반 교실",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "seconds": 240
    }
   ],
   "mini": {
    "type": "speedox",
    "items": [
     {
      "q": "ETA의 A는 Action이다.",
      "a": "O"
     },
     {
      "q": "ETA 포스터는 가로로 인쇄한다.",
      "a": "X"
     },
     {
      "q": "그래프에는 출처를 쓴다.",
      "a": "O"
     },
     {
      "q": "ETA 탐구 과정은 3단계다.",
      "a": "X"
     },
     {
      "q": "사람이 나오는 사진은 동의를 받는다.",
      "a": "O"
     }
    ]
   }
  },
  {
   "id": "read",
   "name": "독서&통계 전시관",
   "place": "본관 1층 스터디 카페",
   "color": "#14A3A8",
   "story": "알록달록 책갈피가 꽂힌 전시관. 단서마다 책갈피 색이 하나씩 — 색을 순서대로 맞춰 책장을 열어라!",
   "lock": {
    "type": "color"
   },
   "pick": 4,
   "pool": [
    {
     "type": "ox",
     "q": "[예시] 통계 포스터 중 원그래프를 쓴 포스터가 있다.",
     "where": "스터디 카페 · 통계 포스터",
     "answer": [
      "~264fpm4p9flcq9ea81td7"
     ]
    },
    {
     "type": "number",
     "q": "[예시] ‘하루 독서 시간’ 통계 포스터에서 가장 많은 응답의 비율(%)은?",
     "where": "스터디 카페 · 통계 포스터",
     "answer": [
      "~14aihhevyu914377zmu67v"
     ]
    },
    {
     "type": "choice",
     "q": "[예시] 다음 중 독서 포스터에 소개된 책이 아닌 것은?",
     "where": "스터디 카페 · 독서 포스터",
     "options": [
      "보기 1",
      "보기 2",
      "보기 3",
      "보기 4"
     ],
     "answer": [
      "~3phu9bq8511d2c7m60bxg"
     ]
    },
    {
     "type": "text",
     "q": "[예시] 독서 포스터 중 표지가 파란 책의 지은이는?",
     "chosung": true,
     "where": "스터디 카페 · 독서 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "cho": "ㅇㅅ"
    },
    {
     "type": "order",
     "q": "[예시] 응답 수가 많은 순서대로 누르세요.",
     "where": "스터디 카페 · 통계 포스터",
     "items": [
      "항목 1",
      "항목 2",
      "항목 3"
     ],
     "ordH": "~2chk9f6m11u1iu3cxvmn43"
    }
   ],
   "posters": [
    {
     "name": "독서 포스터 1",
     "code": "~14zo8h1ysvhb99l6vflnc"
    },
    {
     "name": "독서 포스터 2",
     "code": "~8mz65vtvn11tuqx56pvlq"
    },
    {
     "name": "독서 포스터 3",
     "code": "~v8rywx91rg133c1pgn9z5"
    },
    {
     "name": "독서 포스터 4",
     "code": "~vq6iwm4pdy20ggvw5h2z1"
    },
    {
     "name": "통계 포스터 1",
     "code": "~11sf3wdu43z23ejrp9wpfl"
    },
    {
     "name": "통계 포스터 2",
     "code": "~119i4lrw7oq297meyk97a9"
    },
    {
     "name": "통계 포스터 3",
     "code": "~1cufwhtwdomc80wkuvjn"
    },
    {
     "name": "통계 포스터 4",
     "code": "~ds7tgx43zl1us1rvzqnmz"
    }
   ],
   "booths": [
    {
     "name": "독서 전시 해설",
     "code": "~1k5r4nwxpizjej60xue0w"
    },
    {
     "name": "통계 전시 해설",
     "code": "~9vt81bvy2918pqigslqng"
    }
   ],
   "surprise": [
    {
     "type": "number",
     "q": "[예시] 전시관에서 가장 큰 숫자가 적힌 그래프를 찾아 그 숫자를 써라!",
     "where": "스터디 카페 · 통계 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "seconds": 180
    },
    {
     "type": "text",
     "q": "[예시] 독서 포스터 중 시집을 소개한 포스터의 책 제목은?",
     "where": "스터디 카페 · 독서 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "seconds": 180
    }
   ],
   "mini": {
    "type": "memory",
    "pairs": [
     [
      "평균",
      "모두 더해 개수로 나누기"
     ],
     [
      "중앙값",
      "크기순 가운데 값"
     ],
     [
      "최빈값",
      "가장 많이 나온 값"
     ],
     [
      "원그래프",
      "전체 중 비율 보기"
     ]
    ]
   }
  },
  {
   "id": "club",
   "name": "동아리존",
   "place": "본관 3층 프로젝트 2실",
   "color": "#9B6BE8",
   "story": "동아리들의 비밀 아지트. 문에 새겨진 기호를 맞춰야 한다. 하나는 혼자서 못 여는 단서… 파티원을 모아라!",
   "lock": {
    "type": "symbol"
   },
   "pick": 3,
   "event": {
    "size": 4,
    "title": "파티 미션 · 4인 파티를 모아라",
    "text": "그 자리에서 조각 번호가 모두 다른 4명이 파티를 만드세요. ①②③④ 순서대로 조각을 이어 붙이면 정답입니다.",
    "pieces": [
     "우리",
     "모두",
     "탐구",
     "왕"
    ]
   },
   "pool": [
    {
     "type": "text",
     "q": "동아리 포스터 왼쪽 위 점선 칸에 들어가는 것은? (동아리 ○○)",
     "chosung": true,
     "where": "프로젝트 2실 · 동아리 포스터",
     "answer": [
      "~1yv2xwwqhrqwtzhfh1wag",
      "~3npl7au1sb1ik7enu7f6a"
     ],
     "cho": "ㄹㄱ"
    },
    {
     "type": "choice",
     "q": "동아리 포스터 05번 칸은 무엇을 쓰는 칸일까요?",
     "where": "프로젝트 2실 · 동아리 포스터",
     "options": [
      "외부대회 참여·수상 실적",
      "역할 분배",
      "참고 문헌",
      "느낀 점"
     ],
     "answer": [
      "~1csi0vhx3hd1l7k4j9mj9b"
     ]
    },
    {
     "type": "ox",
     "q": "동아리 포스터의 탐구 과정은 5단계이다.",
     "where": "프로젝트 2실 · 동아리 포스터 03번 칸",
     "answer": [
      "~bixk9vbuaflo780non7l"
     ]
    },
    {
     "type": "order",
     "q": "동아리 포스터 탐구 과정을 순서대로 누르세요.",
     "where": "프로젝트 2실 · 동아리 포스터 03번 칸",
     "items": [
      "실험·활동",
      "정리·발표",
      "조사·계획",
      "주제 정하기"
     ],
     "ordH": "~1cmnqurj2ifr88ziyvip9"
    },
    {
     "type": "text",
     "q": "[예시] 로고에 별이 그려진 동아리의 이름은?",
     "where": "프로젝트 2실 · 동아리 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ]
    }
   ],
   "posters": [
    {
     "name": "[예시] 동아리 포스터 1",
     "code": "~29n6ori1lye21qwf82hhx7"
    },
    {
     "name": "[예시] 동아리 포스터 2",
     "code": "~1g9u51g93zz2encret55ug"
    },
    {
     "name": "[예시] 동아리 포스터 3",
     "code": "~2dprvmg51li2by3g1xugap"
    },
    {
     "name": "[예시] 동아리 포스터 4",
     "code": "~1t05tb63pflzadt35vlb3"
    },
    {
     "name": "[예시] 동아리 포스터 5",
     "code": "~1ie56bsx0pr2c2seyp6vvp"
    },
    {
     "name": "[예시] 동아리 포스터 6",
     "code": "~ag6lx27qr7id1psp4dvn"
    },
    {
     "name": "[예시] 동아리 포스터 7",
     "code": "~25fjlrxqref83miywhmkp"
    },
    {
     "name": "[예시] 동아리 포스터 8",
     "code": "~1t5qltnxkg218mjwi9v88s"
    }
   ],
   "booths": [
    {
     "name": "[예시] 동아리 부스 1",
     "code": "~92rlyxxwj73c82nvtz2"
    },
    {
     "name": "[예시] 동아리 부스 2",
     "code": "~cz1hh6n5l91pfqsvgxex"
    },
    {
     "name": "[예시] 동아리 부스 3",
     "code": "~28mmbwurav11tzeipfvjwm"
    },
    {
     "name": "[예시] 동아리 부스 4",
     "code": "~k654c1eoh5du7qmmsrpz"
    },
    {
     "name": "[예시] 동아리 부스 5",
     "code": "~1tdwi06qkxk7elnncg5cb"
    },
    {
     "name": "[예시] 동아리 부스 6",
     "code": "~7hvmdw82dc1h24j1pmqpc"
    },
    {
     "name": "[예시] 동아리 부스 7",
     "code": "~239xr5h7neig4ir58jk5w"
    },
    {
     "name": "[예시] 동아리 부스 8",
     "code": "~1r27ij1b2nh1g6eqrvnhrh"
    }
   ],
   "surprise": [
    {
     "type": "choice",
     "q": "동아리 포스터 ‘참여 인원’ 칸에서 체크하는 두 가지는?",
     "where": "프로젝트 2실 · 동아리 포스터 02번 칸",
     "options": [
      "팀 / 개인",
      "남 / 여",
      "1학년 / 2학년",
      "선배 / 후배"
     ],
     "answer": [
      "~238i7oplulk8iwwyiorv0"
     ],
     "seconds": 150
    },
    {
     "type": "text",
     "q": "[예시] 지금 바로 ○○ 동아리 부스에서 활동 사진 속 실험 도구 이름을 찾아라!",
     "where": "프로젝트 2실",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ],
     "seconds": 180
    }
   ],
   "mini": {
    "type": "speedox",
    "items": [
     {
      "q": "동아리 포스터에는 로고 칸이 있다.",
      "a": "O"
     },
     {
      "q": "동아리 포스터의 탐구 과정은 4단계다.",
      "a": "O"
     },
     {
      "q": "외부대회 실적 칸은 꼭 써야 한다.",
      "a": "X"
     },
     {
      "q": "참여 인원 칸에 팀명을 쓴다.",
      "a": "O"
     },
     {
      "q": "동아리 포스터의 색은 초록색이다.",
      "a": "X"
     }
    ]
   }
  },
  {
   "id": "contest",
   "name": "외부대회존",
   "place": "본관 4층 프로젝트 1실",
   "color": "#F08A24",
   "story": "트로피가 잠든 명예의 방. 오래된 숫자 다이얼 금고를 돌려 트로피를 꺼내라!",
   "lock": {
    "type": "dial"
   },
   "pick": 3,
   "event": {
    "size": 2,
    "title": "짝 미션 · 함께 시상대에",
    "text": "나와 조각 번호가 다른 친구를 찾아 짝을 지으세요. ① + ② 순서로 이어 붙이면 4자리 숫자가 됩니다.",
    "pieces": [
     "58",
     "13"
    ]
   },
   "pool": [
    {
     "type": "text",
     "q": "외부대회 포스터에서 색이 꽉 채워져 강조된 칸의 이름은?",
     "chosung": true,
     "where": "프로젝트 1실 · 외부대회 포스터 01번 칸",
     "answer": [
      "~1q1flxpypnw1xus7qdflky"
     ],
     "cho": "ㅅㅅ ㅅㅈ"
    },
    {
     "type": "choice",
     "q": "외부대회 포스터 머리 부분에서 체크(□)하는 것은?",
     "where": "프로젝트 1실 · 외부대회 포스터",
     "options": [
      "개인 / 팀",
      "학년 / 반",
      "오전 / 오후",
      "본선 / 예선"
     ],
     "answer": [
      "~1w1ydxfizr71wwlwsilfv"
     ]
    },
    {
     "type": "ox",
     "q": "외부대회 포스터의 ‘산출물 사진’ 칸은 3개이다.",
     "where": "프로젝트 1실 · 외부대회 포스터 05번 칸",
     "answer": [
      "~bixk9vbuaflo780non7l"
     ]
    },
    {
     "type": "order",
     "q": "외부대회 포스터 01번 칸의 항목을 왼쪽부터 순서대로 누르세요.",
     "where": "프로젝트 1실 · 외부대회 포스터 01번 칸",
     "items": [
      "대회명",
      "수상 실적",
      "주최·주관",
      "참가 부문",
      "참여 날짜"
     ],
     "ordH": "~21qzr1x29xejbf2bw6kxu"
    },
    {
     "type": "text",
     "q": "[예시] 금상을 받은 팀의 팀명은?",
     "where": "프로젝트 1실 · 외부대회 포스터",
     "answer": [
      "~1uwdngai7ol1x3rkgr7szh"
     ]
    }
   ],
   "posters": [
    {
     "name": "[예시] 외부대회 포스터 1",
     "code": "~1tcaw8dexfdasjsgpq24g"
    },
    {
     "name": "[예시] 외부대회 포스터 2",
     "code": "~9x1ayb88oyw25xplno72"
    },
    {
     "name": "[예시] 외부대회 포스터 3",
     "code": "~fxs5dsfck3gnhbtpxjtn"
    },
    {
     "name": "[예시] 외부대회 포스터 4",
     "code": "~1phwms38q0wtjf37o43gv"
    },
    {
     "name": "[예시] 외부대회 포스터 5",
     "code": "~1e5wbnr4uoq1128go63oac"
    },
    {
     "name": "[예시] 외부대회 포스터 6",
     "code": "~2ajqlhdfy9t1bo4ofskz10"
    }
   ],
   "booths": [
    {
     "name": "[예시] 외부대회 발표 1",
     "code": "~1hld84bbebx22wjfbtfrb6"
    },
    {
     "name": "[예시] 외부대회 발표 2",
     "code": "~198vxnxkyu1g7wo3lzyha"
    },
    {
     "name": "[예시] 외부대회 발표 3",
     "code": "~jzii5g0yga2d5gi4zvuoq"
    },
    {
     "name": "[예시] 외부대회 발표 4",
     "code": "~2fbj4bx1869s0socg2oi6"
    }
   ],
   "surprise": [
    {
     "type": "ox",
     "q": "외부대회 포스터에는 ‘참가 부문’ 칸이 있다.",
     "where": "프로젝트 1실 · 외부대회 포스터 01번 칸",
     "answer": [
      "~264fpm4p9flcq9ea81td7"
     ],
     "seconds": 120
    },
    {
     "type": "text",
     "q": "외부대회 포스터 06번 칸의 두 항목은 ‘한계·아쉬운 점’과 무엇?",
     "chosung": true,
     "where": "프로젝트 1실 · 외부대회 포스터 06번 칸",
     "answer": [
      "~fkve16p1l7224d0plt8lq"
     ],
     "seconds": 150,
     "cho": "ㄴㄲ ㅈ"
    }
   ],
   "mini": {
    "type": "memory",
    "pairs": [
     [
      "주최",
      "대회를 여는 기관"
     ],
     [
      "부문",
      "참가하는 분야"
     ],
     [
      "산출물",
      "탐구로 만든 결과물"
     ],
     [
      "수상 실적",
      "받은 상"
     ]
    ]
   }
  }
 ],
 "sealed": true
};
