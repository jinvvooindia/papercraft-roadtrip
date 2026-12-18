# 페이퍼 로드트립

종이 공예(페이퍼크래프트) 느낌의 3D 세상을 캠핑 밴이 달리는 작은 프로젝트입니다.
밴이 다가가면 나무·산·동물이 종이처럼 접혀 있다가 솟아오릅니다.

- **영상** (`index.html` + `scene.js`): 밴이 초원 → 숲 → 설산을 지나 호숫가 캠프에 도착하는 24초 필름
- **게임 「웅덩이 피하기」** (`game.html` + `game.js`): 밴을 좌우로 움직여 돌과 웅덩이를 피하고 동전을 모아 캠프까지 가는 운전 게임

## 게임 하기

브라우저 보안 때문에 파일을 더블클릭하면 안 열리고, 작은 로컬 서버로 열어야 합니다.

```
python -m http.server 8765
```

그다음 브라우저에서 `http://localhost:8765/game.html` 을 엽니다. (3D 라이브러리를 인터넷에서 불러오므로 연결이 필요합니다.)

- ⬅ ➡ 방향키 또는 A / D, 휴대폰은 화면 왼쪽·오른쪽 누르기
- 돌·웅덩이에 닿으면 하트 -1 (하트 3개), 동전 +10점
- 점프: 스페이스바 (또는 ⬆ / W, 휴대폰은 왼쪽 아래 점프 버튼). 점프 아이템은 10초마다 도로에 나오고 최대 3개까지 모을 수 있어요. 한 번 뛰면 장애물 하나를 넘어요
- 부스터: 사고 없이 달리면 아래 게이지가 천천히 차요(약 12초). 가득 차면 2초 동안 빨라지고 무적이 되어 바위를 부수며 달려요. 부딪히면 게이지가 0으로 돌아가요

## 영상 다시 만들기

```
pip install playwright numpy pillow
PYTHONUTF8=1 python tools/capture.py . roadtrip:timeline=24,30 --size 1080p --audio
```

Chrome과 ffmpeg가 필요합니다. 결과는 `frames/roadtrip.mp4` 에 생깁니다.
(Windows에서 경로에 한글이 있으면 `PYTHONUTF8=1` 이 없을 때 소리 합치는 단계에서 오류가 납니다.)

## 만든 방법과 라이선스

[xikhar/papercraft](https://github.com/xikhar/papercraft) 키트(MIT 라이선스) 위에 만들었습니다.
`harness.js`, `lib/`, `examples/`, `tools/` 는 그 키트에서 그대로 가져온 파일이고 저작권 표시는 `LICENSE-papercraft` 에 있습니다.
장면(`scene.js`)과 게임(`game.js`)은 이 프로젝트에서 새로 만들었습니다.
