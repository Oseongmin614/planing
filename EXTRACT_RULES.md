# planing 데이터 추출 규칙 (v1, 2026-12-10)

코치 파일(`coaches/*/계획.md`, `일정.md`, `목표.md`)에서 **planing 사이트용 JSON**을 뽑는 규칙.
AI에게 "EXTRACT_RULES.md대로 data/ 다시 뽑아줘"라고 시키면 이 문서만 보고 만들 수 있어야 한다.

## 0. 공통
- 인코딩 UTF-8, 날짜는 `YYYY-MM-DD`, 시각은 `HH:MM`(24시간, KST).
- 기간: 오늘 ~ **2027-05-04**(실기 시험 기간 끝).
- **공개 저장소**라서 다음은 절대 넣지 않는다: 대출·잔액·자산 금액, 계좌, 이메일, 전화번호, 회사 이름. 허용되는 돈 정보는 `settings.json`의 하루/주간 **지출 한도** 뿐.
- 사람 이름은 성민이 직접 말한 호칭(예: "진우형", "누나")만. 성은 쓰지 않는다.
- 모든 항목은 성민 말투 그대로 짧게(반말 명사형): "이지 6km", "헬스 — 가슴·삼두", "공부 — 3시간".
- 확정 안 된 건 `"tentative": true`.

## 1. 파일과 역할
| 파일 | 내용 | 누가 뽑나 |
|---|---|---|
| `data/settings.json` | 디데이, 분야 색, 기상·취침 규칙, 지출 한도, 블록(로드맵) | 메인 코치 + 일상·돈 |
| `data/plan.json` | 날짜별 할 일 목록 | 각 코치가 `data/parts/<분야>.json`로 내고 메인 코치가 합침 |
| `data/details.json` | 항목을 눌렀을 때 나오는 상세(운동 종목·세트, 공부 범위) | 러닝·헬스·커리어 |
| `data/vocab.json` | 산업안전기사 단어장 | 커리어 |

## 2. 분야(cat) 코드 — 색은 settings가 정함
`run`(러닝) · `gym`(헬스) · `study`(공부) · `race`(대회·시험) · `life`(약속·교회·여행) · `rest`(휴식)

## 3. plan.json / parts 형식
```json
{
  "updated": "2026-12-10",
  "days": {
    "2026-12-18": [
      {"id": "2026-12-18-run", "cat": "run", "title": "이지 6km", "time": "12:00", "must": true, "detail": "run-easy-6"},
      {"id": "2026-12-18-gym", "cat": "gym", "title": "헬스 — 상체 회복", "time": "14:00", "must": true, "detail": "gym-recovery-A"},
      {"id": "2026-12-18-church", "cat": "life", "title": "교회", "time": "20:00", "must": false}
    ]
  }
}
```
- `id`: `날짜-분야` (같은 날 같은 분야 두 개면 `-2`).
- `must`: 그 주 "꼭 할 것"만 true. **체크박스는 must:true에만 생긴다.** 주당 must는 3~4개(기상 제외).
- `time`: 모르면 생략. `end` 선택.
- `detail`: details.json의 키. 상세가 없으면 생략.
- 지난 날짜는 다시 뽑을 때 **건드리지 않는다**(체크 기록이 id에 묶여 있음). id는 한 번 정하면 바꾸지 않는다.

## 4. details.json 형식
```json
{
  "gym-chest-A": {"cat": "gym", "title": "상체 A — 가슴·등", "minutes": 60,
    "items": [{"name": "벤치프레스", "sets": "4×8", "note": "RPE 7"}],
    "notes": "하체 무게 금지 주간이면 맨몸으로"},
  "run-hill-6x60": {"cat": "run", "title": "언덕 6×60초", "minutes": 50,
    "items": [{"name": "워밍업", "sets": "15분 이지"}, {"name": "언덕", "sets": "6×60초", "note": "체감 8/10, 내려오며 회복"}],
    "pace": "이지 6:00~6:30, 심박 158↓"},
  "study-s1-past1": {"cat": "study", "title": "1과목 기출 1회", "minutes": 180,
    "items": [{"name": "안전관리론 기출", "sets": "2023-1회 60문제"}, {"name": "오답 정리", "sets": "30분"}]}
}
```
- 키 규칙: `분야-내용-번호` 영문 소문자·하이픈. 같은 루틴은 같은 키를 재사용(예: 매주 월 `gym-upper-A`).

## 5. settings.json 형식
```json
{
  "owner": "성민",
  "range": {"from": "2026-12-10", "to": "2027-05-04"},
  "dday": [{"name": "수원하프", "date": "2027-02-28", "cat": "race"}],
  "colors": {"run": "#2F80ED", "gym": "#F2994A", "study": "#27AE60", "race": "#EB5757", "life": "#9B51E0", "rest": "#828282"},
  "sleep": [{"from": "2026-12-10", "to": "2026-12-31", "bed": "23:00", "wake": "06:30", "note": "..."}],
  "budget": [{"from": "2026-12-12", "to": "2027-01-03", "daily": 20000, "weekly": 140000, "note": "..."}],
  "blocks": [{"name": "기초", "from": "2026-12-21", "to": "2027-01-17", "cat": "run", "summary": "주 30→36km"}],
  "weekly_fixed": [{"dow": "wed", "time": "19:00", "title": "러닝 크루", "cat": "run"}]
}
```

## 6. vocab.json 형식
```json
[{"id": "v001", "term": "TBM", "meaning": "작업 전 위험요인을 함께 확인하는 짧은 안전회의(Tool Box Meeting)", "subject": "1과목 안전관리론", "tag": ["실기빈출"]}]
```
- `subject`: 필기 6과목 이름 중 하나. 뜻은 한두 문장, 시험에 나오는 숫자(기준값)가 있으면 넣는다.

## 7. 다시 뽑는 순서 (AI용)
1. `일정.md`·`목표.md`·`coaches/*/계획.md` 최신본을 읽는다.
2. 오늘 이후 날짜만 다시 만든다. 지난 날짜·기존 id 유지.
3. 위 금지 항목이 없는지 확인한다(금액·계좌·이메일).
4. JSON 문법 검사(`python -m json.tool`) 후 저장. `updated`를 오늘로.
