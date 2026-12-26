/* Shift-aware routines are private to this browser, like the device-local iOS feature. */
(() => {
    'use strict';
    const C = window.SmallRoutinesCore;
    const entry = document.getElementById('small-routines-open');
    if (!C || !entry) return;
    document.getElementById('shift-life-guide-open')?.after(entry);
    const labels = {"집을 나서기 전":{"en":"Before leaving home","zh":"出门前","ja":"家を出る前"},
        "출근 전":{"en":"Before work","zh":"上班前","ja":"出勤前"},
        "퇴근 후":{"en":"After work","zh":"下班后","ja":"退勤後"},
        "잠들기 전":{"en":"Before bed","zh":"睡前","ja":"寝る前"},
        "언제든지":{"en":"Any time","zh":"随时","ja":"いつでも"},
        "매일":{"en":"Every day","zh":"每天","ja":"毎日"},
        "모든 근무일":{"en":"Every workday","zh":"每个工作日","ja":"すべての出勤日"},
        "주간 근무일":{"en":"Day shifts","zh":"白班日","ja":"日勤の日"},
        "야간 근무일":{"en":"Night shifts","zh":"夜班日","ja":"夜勤の日"},
        "완료":{"en":"Done","zh":"完成","ja":"完了"},
        "미완료":{"en":"Incomplete","zh":"未完成","ja":"未完了"},
        "쉼":{"en":"Skipped","zh":"已跳过","ja":"休み"},
        "예정":{"en":"Scheduled","zh":"已安排","ja":"予定"},
        "일정 없음":{"en":"Not scheduled","zh":"无计划","ja":"予定なし"},
        "오늘":{"en":"Today","zh":"今天","ja":"今日"},
        "루틴 상세":{"en":"Routine details","zh":"习惯详情","ja":"ルーティンの詳細"},
        "작은 루틴":{"en":"Small Routines","zh":"小习惯","ja":"小さなルーティン"},
        "루틴 기록":{"en":"Routine history","zh":"小习惯记录","ja":"ルーティンの記録"},
        "루틴 추가":{"en":"Add routine","zh":"添加小习惯","ja":"ルーティンを追加"},
        "뒤로 가기":{"en":"Back","zh":"返回","ja":"戻る"},
        "기록":{"en":"History","zh":"记录","ja":"記録"},
        "기록 보기":{"en":"View history","zh":"查看记录","ja":"記録を見る"},
        "쉬는 중":{"en":"Skipped","zh":"已跳过","ja":"休み"},
        "단식 중":{"en":"Fasting","zh":"禁食中","ja":"断食中"},
        "타이머":{"en":"Timer","zh":"计时器","ja":"タイマー"},
        "오늘의 루틴":{"en":"Today's routines","zh":"今日小习惯","ja":"今日のルーティン"},
        "첫 루틴을 추가해 보세요":{"en":"Add your first routine","zh":"添加第一个小习惯","ja":"最初のルーティンを追加しましょう"},
        "루틴 관리":{"en":"Manage routines","zh":"管理小习惯","ja":"ルーティンを管理"},
        "주별":{"en":"Weekly","zh":"按周","ja":"週別"},
        "월별":{"en":"Monthly","zh":"按月","ja":"月別"},
        "루틴 선택":{"en":"Select routine","zh":"选择习惯","ja":"ルーティンを選択"},
        "루틴":{"en":"Routine","zh":"习惯","ja":"ルーティン"},
        "루틴 이름":{"en":"Routine name","zh":"小习惯名称","ja":"ルーティン名"},
        "이모지":{"en":"Emoji","zh":"表情","ja":"絵文字"},
        "반복":{"en":"Repeat","zh":"重复","ja":"繰り返し"},
        "목적":{"en":"Purpose","zh":"目标","ja":"目的"},
        "잊지 않기":{"en":"Remember","zh":"记得做","ja":"忘れ物防止"},
        "습관 만들기":{"en":"Build a habit","zh":"养成习惯","ja":"習慣づくり"},
        "단식 시간":{"en":"Fasting duration","zh":"禁食时长","ja":"断食時間"},
        "추천 루틴":{"en":"Suggested routines","zh":"推荐的小习惯","ja":"おすすめのルーティン"},
        "저장":{"en":"Save","zh":"保存","ja":"保存"},
        "추가":{"en":"Add","zh":"添加","ja":"追加"},
        "단식 종료":{"en":"End fast","zh":"结束禁食","ja":"断食を終了"},
        "지금 단식을 끝낼까요?":{"en":"End this fast now?","zh":"现在结束禁食吗？","ja":"今、断食を終了しますか？"},
        "목표 시간 전에 끝내면 완료 기록은 남지 않아요.":{"en":"Ending before the goal won’t count as complete.","zh":"提前结束不会记录为已完成。","ja":"目標時刻の前に終了すると、完了記録は残りません。"},
        "단식 시작":{"en":"Start fasting","zh":"开始禁食","ja":"断食を開始"},
        "완료 취소":{"en":"Unmark","zh":"取消完成","ja":"完了を取り消す"},
        "완료하기":{"en":"Complete","zh":"完成","ja":"完了する"},
        "다시 하기":{"en":"Resume today","zh":"恢复今天的计划","ja":"今日のルーティンを再開"},
        "루틴 삭제":{"en":"Delete routine","zh":"删除小习惯","ja":"ルーティンを削除"},
        "이전 주":{"en":"Previous week","zh":"上一周","ja":"前の週"},
        "다음 주":{"en":"Next week","zh":"下一周","ja":"次の週"},
        "이전 달":{"en":"Previous month","zh":"上个月","ja":"前の月"},
        "다음 달":{"en":"Next month","zh":"下个月","ja":"次の月"},
        "예정된 루틴 없음":{"en":"No routines scheduled","zh":"没有安排小习惯","ja":"予定されているルーティンなし"},
        "퇴근 후 스트레칭":{"en":"Stretch after work","zh":"下班后做拉伸","ja":"退勤後にストレッチする"},
        "사원증 확인":{"en":"Check work badge","zh":"检查工牌","ja":"社員証を確認する"},
        "휴대폰 충전하기":{"en":"Charge my phone","zh":"给手机充电","ja":"スマートフォンを充電する"},
        "5분 걷기":{"en":"Walk for 5 minutes","zh":"走路五分钟","ja":"5分歩く"},
        "취침 전 카페인 줄이기":{"en":"Cut back on caffeine before bed","zh":"睡前少摄入咖啡因","ja":"寝る前のカフェインを控える"},
        "내 근무에 맞춰 습관 체크":{"en":"Habits for your shift","zh":"按班次打卡","ja":"勤務に合わせて習慣をチェック"},
        "이 브라우저에 저장할 수 없어요.":{"en":"Could not save in this browser.","zh":"无法保存到此浏览器。","ja":"このブラウザに保存できません。"},
        "이날 예정된 루틴이 없어요":{"en":"No routines scheduled for this day","zh":"这一天没有安排习惯","ja":"この日のルーティンはありません"},
        "루틴과 기록은 이 브라우저에 저장돼요.":{"en":"Your routines and history are saved in this browser.","zh":"习惯和记录保存在此浏览器中。","ja":"ルーティンと記録はこのブラウザに保存されます。"},
        "아직 기록할 루틴이 없어요.":{"en":"Add a routine to see its history.","zh":"添加习惯后即可查看记录。","ja":"ルーティンを追加すると記録を確認できます。"},
        "이 루틴이 삭제됐어요.":{"en":"This routine was deleted.","zh":"该习惯已删除。","ja":"このルーティンは削除されました。"},
        "언제 할까요?":{"en":"When","zh":"什么时间","ja":"タイミング"},
        "예: 출근 전 사원증 챙기기":{"en":"e.g. Pack my work badge","zh":"例如：上班前带好工牌","ja":"例：出勤前に社員証を準備"},
        "이날 쉬기":{"en":"Skip this day","zh":"当天休息","ja":"この日は休む"},
        "이 루틴과 기록을 삭제할까요?":{"en":"Delete this routine and its history?","zh":"删除此习惯及其记录？","ja":"このルーティンと記録を削除しますか？"},
        "간헐적 단식":{"en":"Intermittent fasting","zh":"间歇性禁食","ja":"間欠的断食"},
        "상세":{"en":"Details","zh":"详情","ja":"詳細"},
        "종료 예정":{"en":"Ends","zh":"预计结束","ja":"終了予定"}};
    const extraLabels = [["휴무일", "Days off", "休息日", "公休日"],
        ["휴게 시간", "Work break", "工休时间", "休憩時間"],
        ["식사 후", "After a meal", "餐后", "食後"],
        ["출근 준비", "Before work", "上班准备", "出勤準備"],
        ["근무·식사", "Work & meals", "工作与用餐", "勤務・食事"],
        ["퇴근·회복", "Recovery", "下班与恢复", "退勤・回復"],
        ["하루 종일", "Any time", "全天", "一日中"],
        ["지금", "Now", "现在", "いま"],
        ["주간 근무", "Day shift", "白班", "日勤"],
        ["야간 근무", "Night shift", "夜班", "夜勤"],
        ["휴무", "Day off", "休息", "休み"],
        ["내 근무표", "My schedule", "我的班表", "自分の勤務表"],
        ["{shift} · {n}일차", "{shift} · Day {n}", "{shift} · 第{n}天", "{shift} · {n}日目"],
        ["다음 날 · {shift}", "Tomorrow · {shift}", "明天 · {shift}", "翌日 · {shift}"],
        ["어젯밤({date}) 야간 근무 이어서 기록 중", "Continuing the night shift that started on {date}", "正在记录{date}开始的夜班", "{date}に始まった夜勤の記録中"],
        ["야간 퇴근 후 쉴 시간을 확인해 보세요.", "Plan your rest after the night shift.", "看看夜班下班后的休息时间。", "夜勤明けの休息時間を確認しましょう。"],
        ["교대 맞춤 루틴 팩", "Shift routine packs", "轮班习惯包", "シフト別ルーティンパック"],
        ["야간 생존 팩", "Night shift pack", "夜班习惯包", "夜勤パック"],
        ["주간 리셋 팩", "Day shift pack", "白班习惯包", "日勤パック"],
        ["휴무 회복 팩", "Day off pack", "休息日习惯包", "休日回復パック"],
        ["야간 출근 전 20분 눈 붙이기", "Rest for 20 minutes before work", "夜班前小憩20分钟", "夜勤前に20分仮眠"],
        ["야간 근무 중 카페인 컷오프", "Take a caffeine break on nights", "夜班中暂停咖啡因", "夜勤中のカフェイン休憩"],
        ["퇴근 후 암막·미지근한 샤워", "Dim the lights and shower after work", "下班后遮光、温水淋浴", "退勤後に遮光してシャワー"],
        ["출근 전 20분 낮잠", "Nap for 20 minutes before work", "上班前小睡20分钟", "出勤前に20分仮眠"],
        ["휴게 시간 스트레칭", "Stretch during a break", "休息时伸展", "休憩中にストレッチ"],
        ["선글라스 쓰고 귀가", "Wear sunglasses on the way home", "戴上太阳镜回家", "帰宅時にサングラスをかける"],
        ["출근 전 아침 물 1잔·햇빛", "Start the day with water and daylight", "上班前喝水、晒晨光", "出勤前に水と朝日"],
        ["점심 후 10분 가볍게 걷기", "Walk for 10 minutes after lunch", "午饭后散步10分钟", "昼食後に10分歩く"],
        ["퇴근 후 어깨·허리 5분 스트레칭", "Stretch for 5 minutes after work", "下班后拉伸肩腰5分钟", "退勤後に肩と腰を5分ストレッチ"],
        ["기상 후 물 마시고 가벼운 스트레칭", "Drink water and stretch after waking", "起床后喝水、拉伸", "起床後に水とストレッチ"],
        ["낮 시간 햇빛 쬐며 20분 산책", "Walk outdoors for 20 minutes", "白天户外散步20分钟", "日中に20分散歩"],
        ["잠들기 전 내일 출근 준비 체크", "Prepare for tomorrow before bed", "睡前准备明天的工作用品", "就寝前に翌日の出勤準備"],
        ["담기", "Add pack", "添加", "追加"],
        ["담았어요", "Added", "已添加", "追加済み"],
        ["나의 루틴 목표", "My routine goal", "我的习惯目标", "私のルーティン目標"],
        ["목표 설정","Set goal","设定目标","目標設定"],
        ["목표 이름을 정해 주세요","Give your goal a name","请为目标命名","目標の名前を決めてください"],
        ["작은 루틴에서 목표일까지 남은 날을 확인해요.","See the countdown in Small Routines.","在小习惯中查看目标倒计时。","小さな習慣で目標日までの日数を確認できます。"],
        ["목표 이름 지우기","Clear name","清空名称","名前を消去"],
        ["목표일","Target date","目标日期","目標日"],
        ["D-day 알림","Target date reminder","目标日提醒","当日の通知"],
        ["목표일에 웹을 보고 있을 때 알려드려요.","One reminder if this page is visible at the selected time.","目标日请在提醒时间打开此页面。","目標日の指定時刻にこのページを表示していると一度通知します。"],
        ["작은 루틴 미리보기","Small Routines preview","小习惯预览","小さな習慣のプレビュー"],
        ["목표 저장","Save goal","保存目标","目標を保存"],
        ["지나지 않은 알림 시간을 선택해 주세요.","Choose a future time.","请选择未来的提醒时间。","未来の時刻を選んでください。"],
        ["목표 이름", "Goal name", "目标名称", "目標名"],
        ["목표 날짜", "Target date", "目标日期", "目標日"],
        ["목표 편집", "Edit goal", "编辑目标", "目標を編集"],
        ["목표 추가", "Add goal", "添加目标", "目標を追加"],
        ["목표 삭제", "Delete goal", "删除目标", "目標を削除"],
        ["목표를 삭제할까요?", "Delete this goal?", "删除这个目标吗？", "目標を削除しますか？"],
        ["목표가 완료됐어요", "Goal complete", "目标已完成", "目標を達成しました"],
        ["컨디션 체크인", "After-shift check-in", "下班状态记录", "退勤後の調子"],
        ["개운해요", "Refreshed", "精神饱满", "すっきり"],
        ["무난해요", "Okay", "还不错", "まずまず"],
        ["피곤해요", "Tired", "疲惫", "疲れ気味"],
        ["방전", "Exhausted", "筋疲力尽", "ぐったり"],
        ["교대별", "By shift", "按班次", "シフト別"],
        ["최근 30일", "Last 30 days", "最近30天", "最近30日"],
        ["기록 없음", "No entries", "暂无记录", "記録なし"],
        ["컨디션 {n}회", "{n} check-ins", "状态记录{n}次", "調子の記録{n}回"],
        ["{name} · {n}회", "{name} · {n}", "{name} · {n}次", "{name} · {n}回"],
        ["달성률 {n}%", "{n}% complete", "完成率{n}%", "達成率{n}%"],
        ["이번 달 {n}일 예정", "Scheduled on {n} days this month", "本月计划{n}天", "今月{n}日予定"],
        ["요일 지정", "Specific days", "指定星期", "曜日指定"],
        ["주 N회", "Times a week", "每周N次", "週N回"],
        ["반복할 요일", "Repeat on", "重复的日子", "繰り返す曜日"],
        ["일주일 목표", "Weekly goal", "每周目标", "週の目標"],
        ["주 {n}회", "{n}× a week", "每周{n}次", "週{n}回"],
        ["매주 {days}", "Every {days}", "每周{days}", "毎週{days}"],
        ["이번 주 {done}/{goal}회", "{done}/{goal} this week", "本周 {done}/{goal} 次", "今週 {done}/{goal}回"],
        ["원하는 날 골라서 해요. 못 한 날도 빠진 날로 세지 않아요.", "Pick any days. Open days never count as missed.", "任选日子完成，没做的日子不算缺勤。", "好きな日に。やらなかった日は未達成に数えません。"],
        ["반복할 요일을 골라 주세요.", "Choose at least one day.", "请至少选择一天。", "曜日を選んでください。"],
        ["일주일 목표는 1~6회로 정해 주세요.", "Set a weekly goal of 1 to 6 times.", "每周目标请设为1~6次。", "週の目標は1〜6回にしてください。"],
        ["루틴 아이콘", "Routine icon", "习惯图标", "ルーティンアイコン"],
        ["새싹", "Sprout", "嫩芽", "新芽"],
        ["핀", "Pin", "图钉", "ピン"],
        ["사원증", "Work badge", "工牌", "社員証"],
        ["배터리", "Battery", "电池", "バッテリー"],
        ["스트레칭", "Stretching", "拉伸", "ストレッチ"],
        ["걷기", "Walk", "步行", "歩く"],
        ["달리기", "Running", "跑步", "ランニング"],
        ["컵", "Cup", "杯子", "カップ"],
        ["커피", "Coffee", "咖啡", "コーヒー"],
        ["물", "Water", "水", "水"],
        ["물방울", "Water drop", "水滴", "水滴"],
        ["햇빛", "Sun", "阳光", "太陽"],
        ["선글라스", "Sunglasses", "太阳镜", "サングラス"],
        ["달", "Moon", "月亮", "月"],
        ["침대", "Bed", "床", "ベッド"],
        ["수면", "Sleep", "睡眠", "睡眠"],
        ["산책", "Walk", "散步", "散歩"],
        ["가방", "Backpack", "背包", "リュック"],
        ["책", "Books", "书", "本"],
        ["영양제", "Supplements", "营养补充", "サプリ"],
        ["명상", "Meditation", "冥想", "瞑想"],
        ["목표", "Goal", "目标", "目標"],
        ["알림 시간", "Reminder time", "提醒时间", "通知時刻"],
        ["웹이 열려 있을 때 알려드려요.", "Reminders appear while the web app is open.", "网页应用打开时提醒。", "ウェブアプリを開いている間に通知します。"],
        ["루틴 알림", "Routine reminder", "习惯提醒", "ルーティン通知"],
        ["선택 사항", "Optional", "可选", "任意"],
        ["교대 맞춤 단식", "Fasting timer", "轮班禁食计时", "シフト別断食タイマー"],
        ["식사 시간 예시 · {window}", "Example eating window · {window}", "用餐时间示例 · {window}", "食事時間の例 · {window}"],
        ["더보기", "More actions", "更多操作", "その他の操作"],
        ["오늘 쉬기", "Skip today", "今天跳过", "今日は休む"],
        ["이 루틴과 누적 기록이 함께 삭제돼요.", "This deletes the routine and its entire history.", "这会删除习惯及其全部记录。", "ルーティンとすべての記録を削除します。"],
        ["어떤 루틴을 만들어 볼까요?", "What routine would you like to create?", "想养成什么习惯？", "どんなルーティンを作りますか？"],
        ["직접 입력하기", "Create your own", "自己创建", "自分で作る"],
        ["예: 물 한 잔 마시기", "e.g. Drink a glass of water", "例如：喝一杯水", "例：水を一杯飲む"],
        ["루틴 설정", "Routine settings", "习惯设置", "ルーティン設定"],
        ["추가됨", "Added", "已添加", "追加済み"],
        ["출근 · 퇴근", "Before and after work", "上下班", "出勤・退勤"],
        ["건강", "Health", "健康", "健康"],
        ["단식·식사 시간 보기", "View fasting and eating times", "查看禁食和进餐时间", "断食・食事時間を見る"],
        ["목표일 · D-day", "Target date and countdown", "目标日期和倒计时", "目標日とカウントダウン"],
        ["단식 {fast}시간 · 식사 {eat}시간", "{fast} hr fasting · {eat} hr eating", "禁食{fast}小时 · 进餐{eat}小时", "断食{fast}時間・食事{eat}時間"],
        ["시작 전", "Not started", "未开始", "開始前"],
        ["진행 중", "In progress", "进行中", "進行中"],
        ["남은 단식 시간", "Fasting time left", "剩余禁食时间", "断食の残り時間"],
        ["시작하면 남은 시간을 보여드려요", "Start to see the time remaining", "开始后将显示剩余时间", "開始すると残り時間が表示されます"],
        ["오늘 할 일 {n}개 남았어요", "{n} routines left today", "今天还有{n}项习惯", "今日の残りは{n}件"],
        ["남은 루틴 {n}개", "{n} routines left", "还剩{n}项习惯", "残りのルーティン{n}件"],
        ["오늘 루틴을 다 했어요", "Today's routines are complete", "今日习惯已全部完成", "今日のルーティンを達成しました"],
        ["루틴을 모두 마쳤어요", "All routines complete", "习惯已全部完成", "すべてのルーティンが完了しました"],
        ["취소", "Cancel", "取消", "キャンセル"],
        ["삭제", "Delete", "删除", "削除"],
        ["루틴 편집", "Edit routine", "编辑习惯", "ルーティン編集"],
        ["알림 시간을 확인해 주세요.", "Check the reminder time.", "请检查提醒时间。", "通知時刻を確認してください。"],
        ["목표 이름을 입력해 주세요.", "Enter a goal name.", "请输入目标名称。", "目標名を入力してください。"],
        ["루틴 이름을 입력해 주세요.", "Enter a routine name.", "请输入习惯名称。", "ルーティン名を入力してください。"],
        ["이미 추가한 단식 시간이에요.", "This fasting duration already exists.", "此禁食时长已存在。", "この断食時間は登録済みです。"],
        ["단식 시간은 1~23시간으로 설정해 주세요.", "Choose 1–23 hours.", "请选择1至23小时。", "1〜23時間を選んでください。"],
        ["단식 중에는 시간을 바꿀 수 없어요.", "Stop the timer to change its duration.", "请停止计时后更改时长。", "時間変更はタイマー停止後に行ってください。"],
        ["루틴 설정을 확인해 주세요.", "Check the routine settings.", "请检查习惯设置。", "設定を確認してください。"],
        ["이미 삭제된 루틴이에요.", "This routine has been deleted.", "这个习惯已被删除。", "このルーティンは削除済みです。"],
        ["목표 달성", "Complete goal", "目标完成", "目標達成"],
        ["목표 다시 열기", "Reopen goal", "重新开启目标", "目標を再開"],
        ["목표 달성일", "Target date", "目标日期", "目標日"],
        ["세부 시간대", "Specific timing", "具体时段", "詳しいタイミング"],
        ["리듬 가이드", "Shift rhythm", "轮班节奏", "シフトのリズム"],
        ["출근 전 준비할 루틴을 골라 보세요.", "Choose a routine before your shift.", "选择上班前的习惯。", "出勤前のルーティンを選びましょう。"],
        ["휴무에 맞는 회복 루틴을 골라 보세요.", "Choose a recovery routine for your day off.", "选择适合休息日的恢复习惯。", "休日に合う回復ルーティンを選びましょう。"],
        ["{shift}에 가장 자주 실천했어요.", "Your highest completion rate was on {shift}.", "{shift}的完成率最高。", "{shift}の達成率が最も高くなりました。"],
        ["{shift} · {n}회 체크인", "{shift} · {n} check-ins", "{shift} · {n}次记录", "{shift} · {n}回記録"],
        ["일정 선택", "Choose a routine", "选择习惯", "ルーティンを選択"],
        ["알림 사용", "Set a reminder", "启用提醒", "通知を設定"],
        ["현재 아이콘", "Current icon", "当前图标", "現在のアイコン"],
        ["근무별 설정","Shift settings","按班次设置","勤務別設定"],
        ["근무마다 다르게 설정","Use a goal for each shift","按班次设置目标","勤務別に設定"],
        ["기본","Default","默认","基本"],
        ["{n}시간","{n} h","{n}小时","{n}時間"],
        ["기본 {n}시간","Default {n} h","默认{n}小时","基本{n}時間"],
        ["주간","Day","白班","日勤"],
        ["야간","Night","夜班","夜勤"],
        ["단식 시작하기","Start fasting","开始禁食","断食を開始"],
        ["먹은 시간부터 시작","Start from my last meal","从上次进食开始","最後の食事から開始"],
        ["시간 수정","Edit time","修改时间","時刻を変更"],
        ["오늘 메뉴 보기","Today's menu","今日菜单","今日のメニュー"],
        ["마지막으로 언제 드셨나요?","When did you last eat?","上次进食是什么时候？","最後に食べたのはいつですか？"],
        ["마지막 식사 시간","Last meal time","上次进食时间","最後の食事時刻"],
        ["끝나는 시간","End time","结束时间","終了時刻"],
        ["어제","Yesterday","昨天","昨日"],
        ["내일","Tomorrow","明天","明日"],
        ["{time} 시작","Started {time}","{time}开始","{time}開始"],
        ["{time}부터 시작하기","Start at {time}","从{time}开始","{time}から開始"],
        ["기록 남기기","Save record","保存记录","記録する"],
        ["이미 목표 시간이 지났어요. 완료 기록만 남길 수 있어요.","The goal has passed. Save as complete.","已到目标时间，可以保存完成记录。","目標時刻を過ぎたので完了を記録できます。"],
        ["이미 완료한 날이에요.","Already complete for that date.","当天已经完成。","その日は完了済みです。"],
        ["지금보다 늦은 시간은 고를 수 없어요.","Choose a time no later than now.","不能选择未来的时间。","今より後の時刻は選べません。"],
        ["다른 화면에서 바뀌었어요. 다시 확인해 주세요.","Changed elsewhere. Check again.","设置已变更，请重新确认。","変更されました。もう一度確認してください。"],
        ["시작할 때 근무표에 맞는 시간을 불러와요.","Use the shift at the start time.","按开始时的班次设置时长。","開始時の勤務に合わせます。"],
        ["직접 시작할 때만 타이머가 돌아요. 이 설정은 이 기기에 저장돼요.","Only you start the timer. Settings stay on this device.","仅手动启动计时，设置保存在此设备上。","手動でのみ開始します。設定はこの端末に保存されます。"],
        ["다음 단식부터 적용돼요.","Applies to the next fast.","下次禁食时生效。","次の断食から適用されます。"],
        ["닫기", "Close", "关闭", "閉じる"]];
    for (const [ko, en, zh, ja] of extraLabels) labels[ko] = {en, zh, ja};
    Object.assign(window.AppTranslations || {},labels);
    const language = () => window.AppI18n?.language || 'ko';
    const t = text => labels[text]?.[language()] || window.AppI18n?.t(text) || text;
    const message = (key, values) => t(key).replace(/\{(\w+)\}/g, (_, field) => values[field]);
    const locale = () => ({en:'en-US',zh:'zh-Hans',ja:'ja-JP',ko:'ko-KR'}[language()]);
    function formatCount(done,scheduled,skipped) {
        const values = {
            ko:[scheduled+'개 중 '+done+'개 완료',skipped+'개 쉼','예정된 루틴 없음'],
            en:[done+' of '+scheduled+' completed',skipped+' skipped','No routines scheduled'],
            zh:['已完成 '+done+'/'+scheduled,'休息 '+skipped+' 项','没有安排习惯'],
            ja:[scheduled+'件中'+done+'件完了',skipped+'件休み','予定なし']
        }[language()];
        return [scheduled && values[0],skipped && values[1]].filter(Boolean).join(' · ') || values[2];
    }
    let cachedOverrides = null, cachedRoster = {};
    const store = C.createStore({
        storage: window.localStorage,
        shiftFor(key) {
            const group=localStorage.getItem('shift_active_group') && myGroupOn(key);
            if (!['A','B','C'].includes(group)) return null;
            const raw=localStorage.getItem('shift_overrides_'+group);
            if(raw!==cachedOverrides){
                try{cachedRoster=JSON.parse(raw)||{};}catch{cachedRoster={};}
                cachedOverrides=raw;
            }
            const [year, month, day] = key.split('-').map(Number);
            return getActualShift(new Date(year, month - 1, day, 12), group, cachedRoster);
        }
    });
    const cues = {
        beforeLeaving: ['집을 나서기 전', 'blue'], beforeWork: ['출근 전', 'amber'],
        duringBreak: ['휴게 시간', 'blue'], afterMeal: ['식사 후', 'teal'],
        afterWork: ['퇴근 후', 'teal'], beforeBed: ['잠들기 전', 'violet'], anytime: ['언제든지', 'green']
    };
    const schedules = {daily:'매일', workdays:'모든 근무일', dayShifts:'주간 근무일', nightShifts:'야간 근무일', offDays:'휴무일', weekdays:'요일 지정', weekly:'주 N회'};
    // Date formatters are expensive in the weekly matrix. Keep only the current locale.
    const dateFormats = {
        weekday:{weekday:'short'}, narrow:{weekday:'narrow'}, month:{year:'numeric',month:'long'},
        day:{month:'long',day:'numeric',weekday:'short'}, numeric:{month:'numeric',day:'numeric'},
        clock:{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'}
    };
    let formatLocale, formatters, weekLabels;
    function formatter(key) {
        const current = locale();
        if (current !== formatLocale) {
            formatLocale=current; formatters={}; weekLabels=null;
        }
        return formatters[key] ??= new Intl.DateTimeFormat(current,{timeZone:'UTC',...dateFormats[key]});
    }
    // ISO weekday 1 (Monday) … 7 (Sunday); 2024-01-01 was a Monday.
    const weekdayName = day => formatter('weekday')
        .format(new Date(Date.UTC(2024, 0, day))).replace(/요일$/, '');
    function repeatLabel(r) {
        if (r.schedule === 'weekdays') return (r.weekdays || []).length === 7 ? t(schedules.daily) : message('매주 {days}', {days:(r.weekdays || []).map(weekdayName).join('·')});
        if (r.schedule === 'weekly') return message('주 {n}회', {n:r.timesPerWeek});
        return t(schedules[r.schedule]);
    }
    const slotLabels = {prep:'출근 준비', workMeal:'근무·식사', recovery:'퇴근·회복', allDay:'하루 종일'};
    const slotTints = {prep:'amber', workMeal:'teal', recovery:'violet', allDay:'blue'};
    const kindLabels = {day:'주간 근무', night:'야간 근무', off:'휴무'};
    const conditionLabels = {fresh:'개운해요', ok:'무난해요', tired:'피곤해요', drained:'방전'};
    const pickerIconLabels = {
        sprout:'새싹', pin:'핀', badge:'사원증', battery:'배터리', stretch:'스트레칭',
        walk:'걷기', run:'달리기', cup:'커피', drop:'물방울', sun:'햇빛', sunglasses:'선글라스', moon:'달',
        bed:'침대', sleep:'수면', herb:'산책', bag:'가방', books:'책', pill:'영양제', meditation:'명상'
    };
    const iconToEmoji = C.iconToEmoji;
    const emojiToIcon = {
        ...Object.fromEntries(Object.entries(iconToEmoji).map(([key, value]) => [normEmoji(value), key])),
        '⌛':'timer', '⏱':'timer', '🎯':'target'
    };
    const routineArtwork = {
        sprout:'Sprout', pin:'Pin', badge:'Badge', battery:'Battery', stretch:'Stretch', walk:'Walk',
        run:'Run', cup:'Coffee', drop:'Water', sun:'Sun', sunglasses:'Sunglasses', moon:'Moon', bed:'Bed', sleep:'Sleep',
        herb:'Herb', bag:'Bag', books:'Books', pill:'Pill', meditation:'Meditation', timer:'Fasting',
        target:'Target', fresh:'Fresh', ok:'Okay', tired:'Tired', drained:'Drained'
    };
    const darkArtwork = new Set(['stretch', 'walk', 'run', 'meditation']);
    const marks = {complete:'완료', pending:'미완료', skipped:'쉼', future:'예정', off:'일정 없음'};
    function weekdays() {
        const narrow = formatter('narrow');
        return weekLabels ??= Array.from({length:7},(_,i)=>narrow.format(Date.UTC(2026,10,1+i)));
    }
    function el(tag, cls, text) {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined) node.textContent = cls === 'sr-name' ? text : t(String(text));
        if (cls==='sr-name') node.setAttribute('data-no-i18n','');
        return node;
    }
    function button(text, action, cls, label) {
        const node = el('button', cls, text);
        node.type = 'button';
        if (label) node.setAttribute('aria-label', t(label));
        node.onclick = action;
        return node;
    }
    const iconPaths = {back:'M14 5l-7 7 7 7', next:'M9 5l7 7-7 7', add:'M12 5v14M5 12h14',
        records:'M2 10h4.5v9H2zM9.75 7.5h4.5V19h-4.5zM17.5 5H22v14h-4.5z', edit:'M5 15l10-10 4 4L9 19l-5 1z',
        more:'M5 12h.1m6.9 0h.1m6.9 0h.1', check:'m5 12 4 4 10-10'};
    function normEmoji(value) {
        return String(value || '').replace(/[\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\u200D[\u2640\u2642]$/u, '');
    }
    function resolveIconKey(routine) {
        if (!routine) return 'sprout';
        if (typeof routine === 'string') {
            if (Object.hasOwn(routineArtwork, routine)) return routine;
            const glyph = normEmoji(routine);
            return Object.hasOwn(emojiToIcon, glyph) ? emojiToIcon[glyph] : null;
        }
        if (routine.fasting) return 'timer';
        const glyph = normEmoji(stamp(routine));
        // Earlier night packs stored the Sun key with a generic habit stamp.
        // Explicit Sun selections have their own stamp and must stay unchanged.
        if (routine.id === 'pack-night-survival-2' && routine.icon === 'sun' && glyph === '🌱' &&
            routine.name === '선글라스 쓰고 귀가') return 'sunglasses';
        const byEmoji = Object.hasOwn(emojiToIcon, glyph) ? emojiToIcon[glyph] : null;
        if (byEmoji && (!routine.icon || (routine.icon === 'sprout' && glyph === '🔋') || (routine.icon === 'walk' && glyph === '🙆'))) {
            return byEmoji;
        }
        return Object.hasOwn(routineArtwork, routine.icon) ? routine.icon : byEmoji || null;
    }
    function routineImage(name, variant) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('class', 'sr-routine-svg sr-routine-svg-' + variant);
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS(svg.namespaceURI, 'use');
        use.setAttribute('href', '/assets/routine-icons.svg?v=20261218#' + name);
        svg.append(use);
        return svg;
    }
    function routineTile(source, extraCls = '') {
        const tile = el('span','sr-icon-tile' + (extraCls ? ' ' + extraCls : ''));
        tile.setAttribute('aria-hidden','true');
        const key = resolveIconKey(source);
        if (key && Object.hasOwn(routineArtwork, key)) {
            const artwork = routineArtwork[key];
            if (darkArtwork.has(key)) {
                tile.classList.add('sr-icon-has-dark');
                tile.append(routineImage(artwork, 'light'), routineImage(artwork + 'Dark', 'dark'));
            } else {
                tile.append(routineImage(artwork, 'light'));
            }
        } else {
            const fallback = typeof source === 'object' ? stamp(source) : String(source || '🌱');
            tile.append(el('span', 'sr-emoji-fallback', fallback));
        }
        return tile;
    }
    function icon(name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
        const path = document.createElementNS(svg.namespaceURI,'path');
        path.setAttribute('d',iconPaths[name]);svg.append(path);return svg;
    }
    function iconButton(name, label, act, cls='sr-icon') {
        const b = button('', act, cls, label); b.append(icon(name)); return b;
    }
    const dialog = el('dialog','sr-page'); dialog.id = 'small-routines'; dialog.dataset.fullscreenPage = '';
    dialog.setAttribute('aria-labelledby','sr-title');
    const header = el('header','sr-header'), main = el('div','sr-main'), notice = el('p','sr-notice');
    notice.setAttribute('role','status'); dialog.append(header, main, notice); document.body.append(dialog);
    let selected = C.today(), followsToday = true, period = 'week', cursor = selected, recordId = '';
    let opener = entry, confirmation = null;
    let manage = false, page = null, itemId = null, occurrence = null;
    let addFilter = 'all';
    let fastingClockTimeout = null;
    const collapsed = new Set();
    const fastingHours = [12, 14, 16];
    const fastingName = hours => t('간헐적 단식')+' '+hours+':'+(24-hours);
    function fastingTitle(routine, hours = routine.fasting?.hours) {
        if (!hours) return routine.name;
        const base = routine.fasting.defaultHours ?? routine.fasting.hours;
        return routine.name === fastingName(base) ? fastingName(hours) : routine.name;
    }
    const dates = key => new Date(key+'T12:00:00Z');
    const monthTitle = key => formatter('month').format(dates(key));
    const dayTitle = key => formatter('day').format(dates(key));
    function navigate(view, id, date) {
        const route = {view, id:id || null, date:date || null, source:opener?.id || null};
        history.pushState({...history.state, smallRoutine:route},'', '#small-routines'+(view === 'home' ? '' : '/'+view));
        show(route);
    }
    function back() {
        if (history.state?.smallRoutine) history.back();
        else hide();
    }
    const chains = window.RoutineChains?.connect({
        dialog, refresh, report: text => notice.textContent = text, edit: id => navigate('chain', id)
    });
    function openAdd() {
        addFilter = 'all';
        navigate('add');
    }
    function finishEditing() {
        if (page === 'create' || (page === 'goal' && itemId === 'add')) history.go(-2);
        else back();
    }
    function show(route) {
        page = route.view; dialog.dataset.routinePage = page; itemId = route.id; occurrence = route.date;
        if (confirmation?.open) confirmation.close();
        if (!dialog.open) {
            opener = document.getElementById(route.source) || entry;
            if (route.source === 'bnav-life' && followsToday) selected = C.today();
            dialog.showModal();
            window.dispatchEvent(new CustomEvent('smallroutines:visibility', {detail:{open:true, opener}}));
        }
        main.scrollTop = 0; notice.textContent = ''; render();
        header.querySelector('h1')?.focus({preventScroll:true});
    }
    function hide() {
        clearTimeout(fastingClockTimeout);
        if (dialog.open) {
            if (confirmation?.open) confirmation.close();
            dialog.close();
            window.dispatchEvent(new CustomEvent('smallroutines:visibility', {detail:{open:false, opener}}));
            if (!history.state?.lifeTool) opener?.focus({preventScroll:true});
        }
        page = null;
    }
    function open(trigger = entry) {
        if (dialog.open) return;
        opener = trigger instanceof HTMLElement ? trigger : entry;
        selected = C.today(); followsToday = true; navigate('home');
    }
    window.SmallRoutines = { open, reportRecords: dates => store.records(dates),
        todayProgress() {
            try {
                const due = store.checklist(C.today()).filter(row => row.countsTowardProgress);
                return { scheduled:due.length, completed:due.filter(row=>row.completed).length };
            } catch { return null; }
        }
    };
    entry.onclick = () => open(entry);
    const menuCaption = entry.querySelector('small');
    function refreshMenuCaption() {
        if (!menuCaption || document.hidden || document.body.dataset.view !== 'all') return;
        const count = store.progress(C.today()).completed;
        const caption = count ? '오늘 '+count+'개 완료' : '교대 맞춤 루틴 챙기기';
        if (menuCaption.textContent !== caption) menuCaption.textContent = caption;
    }
    new MutationObserver(refreshMenuCaption).observe(document.body, {attributes:true, attributeFilter:['data-view']});
    dialog.addEventListener('close',refreshMenuCaption);
    refreshMenuCaption();
    dialog.addEventListener('cancel', e => { e.preventDefault(); back(); });
    function syncRoute() {
        if (history.state?.smallRoutine) show(history.state.smallRoutine);
        else hide();
    }
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('work:life-route', syncRoute);
    function receiveLink() {
        if (location.hash !== '#small-routines' && !history.state?.smallRoutine) return;
        if (history.state?.smallRoutine) {
            const route=history.state.smallRoutine;
            opener=document.getElementById(route.source)||entry;
            if(opener===entry)document.getElementById('account-menu-button')?.click();
            return show(route);
        }
        history.replaceState(history.state,'',location.pathname+location.search);
        document.getElementById('account-menu-button')?.click();
        navigate('home');
    }
    function takeAction(action) {
        try { notice.textContent=''; action(); }
        catch (err) { notice.textContent=t(labels[err.message] ? err.message : '이 브라우저에 저장할 수 없어요.'); }
    }
    function setDate(key) {
        selected=key; followsToday=key===C.today(); render();
    }
    function pager(title, previous, next, reset, unit='주') {
        const row=el('div','sr-pager');
        row.append(el('h2','',title));
        if (reset) row.append(button('오늘',reset,'sr-today'));
        row.append(iconButton('back','이전 '+unit,previous),iconButton('next','다음 '+unit,next));
        return row;
    }
    function markNode(state, emoji) {
        const node=el('span','sr-mark sr-'+state, state==='complete' ? (emoji || '✓') : state==='skipped' ? '−' : state==='off' ? '·' : '');
        node.setAttribute('aria-hidden','true'); return node;
    }
    function stamp(routine) { return routine.emoji || C.emojiFor(routine.name, routine.purpose); }
    function summary(done, scheduled, skipped) {
        return formatCount(done,scheduled,skipped);
    }
    function choices(label, values, initial, changed, iconChoice = false) {
        const group = el('fieldset','sr-choice');
        group.append(el('legend','sr-field',label));
        const chips = el('div','sr-chips' + (iconChoice ? ' sr-icon-picker' : ''));
        group.append(chips);
        let selectedValue = initial;
        const buttons = new Map();
        function select(value) {
            selectedValue = value;
            for (const [key, chip] of buttons) chip.setAttribute('aria-pressed', String(key === value));
        }
        for (const [key, title] of Object.entries(values)) {
            const chip = button(iconChoice ? '' : title, () => { select(key); changed?.(key); }, '', title);
            if (iconChoice) chip.append(routineTile(key, 'sr-tile-picker'));
            buttons.set(key,chip); chips.append(chip);
        }
        select(initial);
        return {group, buttons, select, get value() { return selectedValue; }};
    }
    function ask(title, description, action, actionLabel = '삭제') {
        if (confirmation?.open) return;
        const sheet = el('dialog','sr-confirm');
        const heading = el('h2','',title); heading.id = 'sr-confirm-title';
        sheet.setAttribute('aria-labelledby',heading.id);
        const cancel = button('취소',()=>sheet.close(),'sr-text');
        sheet.append(heading);
        if (description) sheet.append(el('p','sr-secondary',description));
        const actions = el('div','sr-actions');
        actions.append(cancel,button(actionLabel,()=>{sheet.close();takeAction(action);},'sr-danger'));
        sheet.append(actions);dialog.append(sheet);confirmation=sheet;
        sheet.addEventListener('close',()=>{sheet.remove(); if (confirmation===sheet) confirmation=null;},{once:true});
        sheet.showModal();cancel.focus();
    }
    function deleteRoutine(r) {
        ask('이 루틴과 기록을 삭제할까요?', '이 루틴과 누적 기록이 함께 삭제돼요.', ()=>{
            store.remove(r.id); if (page==='detail') back(); else render();
        });
    }
    function toggleQuick(row, open) {
        const panel = row.querySelector('.sr-quick');
        const trigger = row.querySelector('.sr-more');
        panel.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
    }
    function clockLabel(stamp, date) {
        if (!stamp) return '';
        return (C.today(stamp) > date ? t('다음 날') + ' ' : '') +
            formatter('clock').format(stamp);
    }
    function routineRow(e) {
        const r=e.routine, row=el('div','sr-row'), detail=()=>navigate('detail',r.id,e.date);
        row.dataset.tint=cues[r.cue][1];
        const action=button('', () => {
            if (e.skipped) { detail(); return; }
            takeAction(()=>{store.setCompleted(r.id,e.date,!e.completed);render();});
        }, 'sr-check');
        action.dataset.routine=r.id;
        const state=e.completed?'complete':e.skipped?'skipped':e.canCheck?'pending':'future';
        const mark=markNode(state, '✓');
        const copy=el('span','sr-row-copy');
        copy.append(el('span','sr-name',r.name));
        const time=e.completed ? e.completedAt : e.time;
        if (time && !e.skipped) copy.append(el('small','sr-foot',e.completed && Date.now()-time<60000 ?
            '방금 완료' : clockLabel(time,e.date)+' '+t(e.completed?'완료':'알림')));
        action.append(mark, routineTile(r), copy);
        if (e.skipped) {
            action.append(el('small','sr-secondary','쉬는 중'));
        } else {
            if (e.weekly) action.append(el('small','sr-secondary',message('이번 주 {done}/{goal}회',e.weekly)));
            action.disabled=!e.canCheck;
            action.setAttribute('aria-pressed',String(e.completed));
            action.setAttribute('aria-label',r.name+' '+t(e.completed?'완료 취소':'완료'));
        }
        const line=el('div','sr-row-line');
        line.append(action,iconButton('next',r.name+' '+t('상세'),detail));
        const quick=el('div','sr-quick');quick.hidden=true;
        const more=iconButton('more',r.name+' '+t('더보기'),()=>toggleQuick(row,quick.hidden),'sr-more sr-icon');
        more.setAttribute('aria-expanded','false');line.append(more);
        if (!r.fasting && !e.completed && e.date<=C.today()) {
            const label=e.skipped?'다시 하기':(e.date===C.today()?'오늘 쉬기':'이날 쉬기');
            quick.append(button(label,()=>takeAction(()=>{store.setSkipped(r.id,e.date,!e.skipped); render();}),'sr-text'));
        }
        quick.append(button('루틴 삭제',()=>deleteRoutine(r),'sr-danger'));
        row.append(line,quick);
        return row;
    }
    function goalCard() {
        const goal=store.getGoal(), card=el('section','sr-card sr-feature');
        const header=el('div','sr-feature-title');
        header.append(el('h2','','나의 루틴 목표'),button(goal?'목표 편집':'목표 추가',()=>navigate('goal'),'sr-text'));
        card.append(header);
        if (goal) {
            const remaining=Math.round((dates(goal.date)-dates(C.today()))/86400000);
            const badge=el('strong','sr-goal-day',goal.done?'목표가 완료됐어요':remaining===0?'D‑day':remaining>0?'D−'+remaining:'D+'+Math.abs(remaining));
            const row=el('div','sr-goal-head');
            const copy=el('div','sr-goal-copy');
            copy.append(badge,el('p','sr-name',goal.title),el('p','sr-foot',dayTitle(goal.date)));
            row.append(routineTile('target','sr-tile-lg'),copy);
            card.append(row,
                button(goal.done?'목표 다시 열기':'목표 달성',()=>takeAction(()=>{store.setGoal({...goal,done:!goal.done});render();}),'sr-text'));
        }
        return card;
    }
    function packCard(routines, context) {
        const card=el('details','sr-card sr-feature');
        const matching={night:'nightShifts',day:'dayShifts',off:'offDays'}[context.kind];
        const ordered=[...C.packs].sort((a,b)=>Number(b.schedule===matching)-Number(a.schedule===matching));
        const firstDay=context.dayNumber===1 && selected===C.today() && !context.carrying && ['night','day'].includes(context.kind);
        const heading=el('summary','','교대 맞춤 루틴 팩');
        if (context.kind && matching) heading.append(el('small','sr-pack-tag',kindLabels[context.kind]));
        card.open=!routines.length;
        card.append(heading);
        for (const pack of ordered) {
            const group=el('details','sr-pack-group');
            group.open=pack===ordered[0];
            const choices={}, head=el('summary','',pack.name);
            group.append(head);
            const save=options=>takeAction(()=>{store.addPack(pack.id,t,options);render();});
            for(const [i,[name,iconKey,cue,reminder]] of pack.items.entries()) {
                if(routines.some(r=>r.id==='pack-'+pack.id+'-'+i || r.name===t(name))) continue;
                choices[i]=reminder||null;
                const line=el('div','sr-pack');
                const copy=el('div'), label=el('label','sr-time-choice'), toggle=el('input'), clock=el('input');
                toggle.type='checkbox'; toggle.checked=!!reminder;
                const night = pack.schedule === 'nightShifts';
                clock.type='time';clock.value=reminder || ({afterWork:night?'08:30':'20:30',duringBreak:night?'22:30':'10:30',afterMeal:night?'02:00':'13:00'}[cue]||'10:00');
                clock.hidden=!reminder;
                clock.setAttribute('aria-label',t(name)+' '+t('알림 시간'));
                toggle.onchange=clock.onchange=()=>{
                    if(!clock.value)toggle.checked=false;
                    clock.hidden=!toggle.checked; choices[i]=toggle.checked ? clock.value : null;
                };
                label.append(toggle,el('span','','알림'));
                copy.append(el('strong','',name),label,clock);
                line.append(routineTile(iconKey,'sr-tile-sm'),copy,button('추가',()=>save({[i]:choices[i]}),'sr-text',t(name)+' '+t('추가')));
                group.append(line);
            }
            const count=Object.keys(choices).length;
            if(firstDay && matching===pack.schedule && count && localStorage.getItem(C.storageKey+':transition')!==selected) {
                const suggestion=el('div','sr-transition');
                suggestion.append(button(context.kind==='night'?'야간 첫날에 맞는 루틴 보기':'주간 첫날에 맞는 루틴 보기',()=>{
                    card.open=true;group.open=true;card.scrollIntoView({block:'start'});
                },'sr-text'),button('×',()=>{localStorage.setItem(C.storageKey+':transition',selected);suggestion.remove();},'sr-text','닫기'));
                main.append(suggestion);
            }
            const add=button(count ? count+'개 한 번에 담기' : '담았어요',()=>save(choices),'sr-text',t(pack.name)+' '+t('담기'));
            add.disabled=!count;
            group.append(add);card.append(group);
        }
        card.append(el('p','sr-foot','웹이 열려 있을 때 알려드려요.'));
        return card;
    }
    function conditionHistory(today) {
        const card=el('details','sr-card sr-feature');
        card.append(el('summary','','퇴근 후 컨디션'));
        const opt=el('input'), label=el('label','sr-time-choice');
        opt.type='checkbox';opt.checked=localStorage.getItem(C.storageKey+':checkout')==='on';
        opt.onchange=()=>localStorage.setItem(C.storageKey+':checkout',opt.checked?'on':'off');
        label.append(opt,el('span','','퇴근 시간에 기록 알림 받기'));
        card.append(label,el('small','sr-foot','웹이 열려 있을 때 알려드려요.'));
        const values=Array.from({length:7},(_,i)=>store.getCondition(C.addDays(today,-i))).filter(Boolean);
        if(values.length) {
            card.append(el('h3','','최근 7일'));
            for(const [key,title] of Object.entries(conditionLabels)){
                const row=el('div','sr-transition'), bar=el('progress');
                bar.max=values.length;bar.value=values.filter(v=>v===key).length;
                row.append(el('span','',title),bar,el('small','',bar.value+'일'));card.append(row);
            }
        }
        return card;
    }
    function checkInCard(date) {
        const card=el('section','sr-card sr-feature');
        card.append(el('h2','','컨디션 체크인'),el('p','sr-foot',dayTitle(date)));
        const chips=el('div','sr-chips sr-conditions');
        for (const [key,label] of Object.entries(conditionLabels)) {
            const chip=button('',()=>takeAction(()=>{store.setCondition(date,key);render();}));
            chip.setAttribute('aria-pressed',String(store.getCondition(date)===key));
            chip.append(routineTile(key,'sr-tile-mood'),el('span','',label));
            chips.append(chip);
        }
        card.append(chips);return card;
    }
    function endFast(routine) {
        ask('지금 단식을 끝낼까요?', '목표 시간 전에 끝내면 완료 기록은 남지 않아요.',()=>{
            const live = store.list().find(item=>item.id===routine.id);
            if (live?.fasting?.startedAt === routine.fasting.startedAt) store.setFasting(routine.id,false);
            render();
        }, '단식 종료');
    }
    function openMealMenu() {
        // Let the host dock close first so the menu owns focus and back navigation.
        if (!history.state?.smallRoutine) { hide(); window.TodayMenu.openToday(); return; }
        window.addEventListener('popstate', () => window.TodayMenu.openToday(), {once:true});
        back();
    }
    const kstTime = instant => new Date(instant + 9 * 3600000).toISOString().slice(11,16);
    function fastingTimeLabel(instant) {
        const key = C.today(instant), current = C.today();
        const day = key === current ? '오늘' : key === C.addDays(current,1) ? '내일' : '어제';
        return t(day) + ' ' + kstTime(instant);
    }
    function fastingEditor() {
        const routine = store.list().find(r => r.id === itemId);
        if (!routine?.fasting) { main.append(el('p','sr-empty','이 루틴이 삭제됐어요.')); return; }
        if (page === 'fastGoals') return fastingGoals(routine);
        const existing = routine.fasting.startedAt;
        const instant = existing ? Date.parse(existing) : Date.now(), current = C.today();
        const panel = el('section','sr-card sr-feature sr-fast-edit');
        panel.append(el('h2','','마지막으로 언제 드셨나요?'));
        const date = el('select'), time = el('input'), inputs = el('div','sr-fast-inputs');
        date.setAttribute('aria-label',t('날짜'));
        for (const key of [current, C.addDays(current,-1)]) {
            const option = el('option','',dayTitle(key));
            option.value = key;
            date.append(option);
        }
        date.value = C.today(instant);
        time.type='time';time.required=true;time.setAttribute('aria-label',t('마지막 식사 시간'));time.value=kstTime(instant);
        inputs.append(date,time);
        const end = el('strong'), endRow = el('div','sr-feature-title'), hint=el('p','sr-foot');
        endRow.append(el('span','','끝나는 시간'),end);
        hint.setAttribute('role','status');
        const confirm=button('저장',()=>takeAction(()=>{
            const previous = confirm.textContent;
            const {start, past} = preview();
            // Do not silently turn the start action into a completed record at the time boundary.
            if (confirm.disabled || previous !== confirm.textContent) return;
            if (!store.setFastingAt(routine.id,start,existing,past)) {
                hint.textContent=t('다른 화면에서 바뀌었어요. 다시 확인해 주세요.');
                return;
            }
            back();
        }),'sr-primary');
        function preview() {
            const start = Date.parse(date.value+'T'+time.value+':00+09:00');
            const valid = Number.isFinite(start) && start <= Date.now();
            confirm.disabled = !valid;
            if (!valid) {
                end.textContent='—';
                hint.textContent=t(time.value ? '지금보다 늦은 시간은 고를 수 없어요.' : '마지막 식사 시간');
                confirm.textContent=t('저장');
                return {};
            }
            const plan = store.fastingPlan(routine,start), past = plan.end <= Date.now();
            const completed = past && store.mark(routine.id,C.today(plan.end)) === 'complete';
            confirm.disabled = completed;
            hint.textContent = completed ? t('이미 완료한 날이에요.') : past ? t('이미 목표 시간이 지났어요. 완료 기록만 남길 수 있어요.')
                : [t(kindLabels[plan.kind] || '기본'), message('{n}시간',{n:plan.hours})].join(' · ');
            confirm.textContent = past ? t('기록 남기기') : existing ? t('저장') : message('{time}부터 시작하기',{time:time.value});
            end.textContent = fastingTimeLabel(plan.end);
            return {start, past};
        }
        date.onchange=preview; time.oninput=preview; time.onchange=preview;
        panel.append(inputs,endRow,hint,confirm);
        main.append(panel);preview();
    }
    function fastingGoals(routine) {
        const draft = {...routine.fastingByShift};
        const common = routine.fasting.defaultHours ?? routine.fasting.hours;
        const panel=el('section','sr-card sr-feature');
        const row=el('div','sr-fast-head');
        row.append(routineTile('timer'),el('h2','sr-name',routine.name));
        const label=el('label','sr-feature-title'), enabled=el('input','sr-goal-toggle');
        enabled.type='checkbox';enabled.setAttribute('role','switch');
        enabled.checked=Boolean(routine.fastingByShiftEnabled);
        label.append(el('span','','근무마다 다르게 설정'),enabled);
        panel.append(row,label,el('p','sr-foot','시작할 때 근무표에 맞는 시간을 불러와요.'));
        main.append(panel);
        const settings = el('div','sr-shift-goals');
        for (const [kind, title, art] of [['day','주간','sun'],['night','야간','moon'],['off','휴무','sprout']]) {
            const section = el('section','sr-card sr-feature'), heading = el('div','sr-fast-head');
            const caption = el('span','sr-foot');
            function update() { caption.textContent=message(draft[kind] ? '{n}시간' : '기본 {n}시간',{n:draft[kind] || common}); }
            heading.append(routineTile(art),el('h2','',title),caption);
            const values = {'0':'기본'};
            for (const n of fastingHours) values[n]=message('{n}시간',{n});
            const options = choices(title,values,String(draft[kind] || 0), key=>{
                if (Number(key)) draft[kind]=Number(key); else delete draft[kind];
                update();
            });
            update();
            section.append(heading,options.group);
            settings.append(section);
        }
        enabled.onchange=()=>{settings.hidden=!enabled.checked;};
        enabled.onchange();
        main.append(settings,el('p','sr-foot','직접 시작할 때만 타이머가 돌아요. 이 설정은 이 기기에 저장돼요.'));
        if (routine.fasting.startedAt) main.append(el('p','sr-foot','다음 단식부터 적용돼요.'));
        main.append(button('저장',()=>takeAction(()=>{
            store.save({id:routine.id,fastingByShift:draft,fastingByShiftEnabled:enabled.checked});
            back();
        }),'sr-primary'));
    }
    function fastingCard(row) {
        const routine=row.routine, box=el('section','sr-card sr-feature');
        const head=el('div','sr-fast-head');
        const summary=el('div','sr-fast-copy');
        const start=routine.fasting.startedAt ? Date.parse(routine.fasting.startedAt) : null;
        const active = start !== null, current = selected === C.today();
        const plan = store.fastingPlan(routine, start ?? Date.now());
        const hours = active || !current ? routine.fasting.hours : plan.hours;
        const caption = active ? message('{time} 시작',{time:fastingTimeLabel(start)})
            : message('단식 {fast}시간 · 식사 {eat}시간',{fast:hours,eat:24-hours});
        // Preserve user-chosen names, only update the auto-generated ratio to match the timer.
        const name = fastingTitle(routine,hours);
        const heading=el('h2','sr-name');
        const detail=button('',()=>navigate('detail',routine.id,row.date),'sr-fast-detail');
        detail.textContent=name;
        heading.append(detail);
        summary.append(heading,el('span','sr-foot',caption));
        const state=el('span','sr-fast-status',active?'진행 중':row.completed?'완료':'시작 전');
        state.toggleAttribute('data-running',active);
        head.append(routineTile('timer'),summary,state);
        box.append(head);
        if (current) {
            const links=el('div','sr-fast-links');
            const settings=button('근무별 설정',()=>navigate('fastGoals',routine.id),'sr-text');
            settings.append(icon('next'));
            links.append(el('span','sr-foot',kindLabels[plan.kind] || ''),settings);
            box.append(links);
        }
        if (active && current) {
            const end = start + hours * 3600000;
            const clock=el('div','sr-fast-clock');
            clock.dataset.start=String(start);
            clock.dataset.end=String(end);
            const value=el('strong','sr-fast-remaining'), ring=el('div','sr-fast-ring');
            ring.append(value,el('small','sr-foot','남은 단식 시간'));
            const endLabel=el('div','sr-fast-end');
            endLabel.append(el('p','sr-foot','종료 예정'), el('strong','',fastingTimeLabel(end)));
            clock.append(ring,endLabel);
            const menu = button('오늘 메뉴 보기',openMealMenu,'sr-meal-open');
            menu.append(icon('next'));
            box.append(clock,menu);
            const actions=el('div','sr-fast-actions');
            actions.append(button('시간 수정',()=>navigate('fastTime',routine.id)),
                button('단식 종료',()=>endFast(routine)));
            box.append(actions);
        } else if (current) {
            box.append(button('단식 시작하기',()=>takeAction(()=>{store.setFasting(routine.id,true); render();main.scrollTop=0;}),'sr-primary sr-fast-button'),
                button('먹은 시간부터 시작',()=>navigate('fastTime',routine.id),'sr-text sr-fast-past'));
        }
        return box;
    }
    function updateFastingClocks() {
        clearTimeout(fastingClockTimeout);
        const clocks=main.querySelectorAll('.sr-fast-clock');
        if (!clocks.length || document.hidden) return;
        const now=Date.now();
        for (const clock of clocks) {
            const remaining=Number(clock.dataset.end)-now;
            if (remaining<=0) { takeAction(render); return; }
            const seconds=Math.ceil(remaining/1000);
            const time=[Math.floor(seconds/3600), Math.floor(seconds%3600/60), seconds%60];
            clock.querySelector('.sr-fast-remaining').textContent=time.map(part=>String(part).padStart(2,'0')).join(':');
            const elapsed = Math.max(0, now - Number(clock.dataset.start));
            clock.style.setProperty('--sr-ratio', elapsed / (elapsed + remaining) * 100 + '%');
        }
        fastingClockTimeout=setTimeout(updateFastingClocks,1000);
    }
    function progressCard(entries,counted,done,today) {
        const hero=el('section','sr-card sr-hero');
        const status=summary(done,counted.length,entries.filter(item=>item.skipped).length);
        const progress=el('div','sr-progress');
        const bar=el('progress','sr-progress-bar');
        bar.max=counted.length||1;bar.value=done;bar.setAttribute('aria-label',status);
        const progressCopy=el('div','sr-progress-copy');
        const remaining=counted.find(item=>!item.completed && item.time>=Date.now()) ||
            counted.find(item=>!item.completed && !item.routine.fasting) || counted.find(item=>!item.completed);
        let title='예정된 루틴 없음';
        if (counted.length && selected>today) title={ko:counted.length+'개 예정',en:counted.length+' planned',ja:counted.length+'件予定',zh:counted.length+'项计划'}[language()];
        else if (remaining) title=message(selected===today?'오늘 할 일 {n}개 남았어요':'남은 루틴 {n}개',{n:counted.length-done});
        else if (counted.length) title=selected===today?'오늘 루틴을 다 했어요':'루틴을 모두 마쳤어요';
        // With nothing scheduled the headline already says so; offer the next step instead of repeating it.
        const hasFasting = selected===today && entries.some(item=>item.routine.fasting);
        if (!counted.length && hasFasting) title='간헐적 단식';
        const foot=remaining && selected===today ? [t(remaining.routine.fasting ? '진행 중':'다음'),fastingTitle(remaining.routine),clockLabel(remaining.time,remaining.date)].filter(Boolean).join(' · ')
            : !counted.length && hasFasting ? t('시작하면 남은 시간을 보여드려요')
            : !counted.length && !entries.some(item=>item.skipped) ? t('상단 +로 루틴을 추가할 수 있어요.') : status;
        progressCopy.append(el('h2','',title), el('p','sr-foot',foot));
        progress.append(progressCopy);hero.append(progress);if(counted.length)hero.append(bar);
        return hero;
    }
    function home() {
        const routines=store.list(), entries=store.checklist(selected,routines);
        const today=C.today(), context=store.shiftContext(selected);
        for (const e of entries) e.time=store.reminderAt(e.routine,e.date);
        entries.sort((a,b)=>(a.time??Infinity)-(b.time??Infinity));
        const card=el('section','sr-card sr-week');
        const navigation=el('div','sr-week-navigation');
        navigation.append(iconButton('back','이전 주',()=>setDate(C.addDays(selected,-7)),'sr-icon sr-week-arrow'));
        if (selected!==today) navigation.append(button('오늘',()=>setDate(today),'sr-today'));
        navigation.append(iconButton('next','다음 주',()=>setDate(C.addDays(selected,7)),'sr-icon sr-week-arrow'));
        card.append(navigation);
        const strip=el('div','sr-strip');
        const days=store.progressDays(C.week(selected),routines), dayLabels=weekdays();
        const shortLabels={
            ko:{day:'주',night:'야',off:'휴',specialDay:'주특',specialNight:'야특',leave:'연차',half:'반차',unpaid:'무급'},
            en:{day:'D',night:'N',off:'Off',specialDay:'D+',specialNight:'N+',leave:'AL',half:'½',unpaid:'UL'},
            zh:{day:'白',night:'夜',off:'休',specialDay:'白加',specialNight:'夜加',leave:'年假',half:'半假',unpaid:'无薪'},
            ja:{day:'日',night:'夜',off:'休',specialDay:'日特',specialNight:'夜特',leave:'有休',half:'半休',unpaid:'無給'}
        }[language()];
        for (const [i,d] of days.entries()) {
            const shift=store.shiftOn(d.date), type=shift?.type;
            const kind=type?.startsWith('SPECIAL_NIGHT')?'specialNight':type?.startsWith('SPECIAL_DAY')?'specialDay':type==='LEAVE'?'leave':type?.startsWith('UNPAID')?'unpaid':type?.startsWith('HALF')?'half':C.shiftKind(shift);
            const description=[kindLabels[kind] || shift?.name, summary(d.completed,d.scheduled,d.skipped)].filter(Boolean).map(t).join(' · ');
            const b=button('',()=>setDate(d.date),'sr-day',dayTitle(d.date)+' · '+description);
            b.setAttribute('aria-pressed',String(d.date===selected));
            if (d.date===today) b.setAttribute('aria-current','date');
            b.append(el('small','',dayLabels[i]),el('strong','sr-date-number',String(Number(d.date.slice(-2)))));
            if (kind) {
                const badge=el('span','sr-shift-badge');
                badge.setAttribute('data-no-i18n','');
                badge.textContent=shortLabels[kind];
                badge.toggleAttribute('data-compact',shortLabels[kind].length>1);
                badge.dataset.kind=kind;
                b.append(badge);
            }
            b.onkeydown=event=>{
                const step={PageUp:-7,PageDown:7}[event.key];
                if (!step) return;
                event.preventDefault();
                setDate(C.addDays(selected,step));
                main.querySelector('.sr-day[aria-pressed="true"]')?.focus({preventScroll:true});
            };
            strip.append(b);
        }
        card.append(strip);main.append(card);
        if (selected===today) chains?.cards(main);
        const counted=entries.filter(item=>item.countsTowardProgress), done=counted.filter(item=>item.completed).length;
        // The fasting card already shows timing and progress. Keep the summary
        // for mixed days, historical dates, and days with completed routines.
        const onlyFasting = selected===today && entries.length>0 &&
            entries.every(item=>item.routine.fasting && !item.completed);
        const hero = routines.length && !onlyFasting ? progressCard(entries,counted,done,today) : null;
        if (routines.length && context.carrying) {
            const note=el('p','sr-night-note',message('어젯밤({date}) 야간 근무 이어서 기록 중',{date:language()==='ko'?Number(context.anchor.slice(5,7))+'/'+Number(context.anchor.slice(8)):formatter('numeric').format(dates(context.anchor))}));
            if (hero) hero.prepend(note);
            else card.append(note);
        }
        if (hero) main.insertBefore(hero,card);
        if (!entries.length && !main.querySelector('.rc-card')) {
            const empty=el('section','sr-card sr-empty');
            empty.append(el('h2','',routines.length?'이날 예정된 루틴이 없어요':'첫 루틴을 추가해 보세요'));
            if (!routines.length) empty.append(button('루틴 추가',openAdd,'sr-text'));
            main.append(empty);
        }
        const fasting = entries.filter(e => e.routine.fasting);
        for (const e of fasting) if (!e.routine.fasting.startedAt || selected!==today) main.append(fastingCard(e));
        main.prepend(...fasting.filter(e => e.routine.fasting.startedAt && selected===today).map(fastingCard));
        main.append(packCard(routines,context));
        if(context.checkInDate)main.append(checkInCard(context.checkInDate));
        for (const [slot,slotCues] of Object.entries(C.slots)) {
            const items=entries.filter(e=>!e.routine.fasting && !e.completed && slotCues.includes(e.routine.cue)); if (!items.length) continue;
            const section=el('section','sr-group');section.dataset.tint=slotTints[slot];
            const b=button('',()=>{if(collapsed.has(slot))collapsed.delete(slot);else collapsed.add(slot);render();},'sr-group-heading');
            b.setAttribute('aria-expanded',String(!collapsed.has(slot)));
            b.append(el('span','sr-group-dot'),el('h2','',slotLabels[slot]));
            if(context.activeSlot===slot)b.append(el('span','sr-now','지금'));
            const group=entries.filter(e=>!e.routine.fasting && slotCues.includes(e.routine.cue) && e.countsTowardProgress);
            b.append(el('small','',group.filter(i=>i.completed).length+'/'+group.length));
            section.append(b);
            if (!collapsed.has(slot)) {
                const rows=el('div','sr-card');items.forEach(e=>rows.append(routineRow(e)));section.append(rows);
            }
            main.append(section);
        }
        const checked=entries.filter(e=>e.completed&&!e.routine.fasting);
        if(checked.length){
            const group=el('details','sr-card sr-feature');
            group.open=true;
            group.append(el('summary','','완료한 루틴 '+checked.length+'개'));
            checked.forEach(e=>group.append(routineRow(e)));main.append(group);
        }
        if(selected===today && done && done===counted.length) {
            const tomorrow=C.addDays(today,1);
            const planned=store.checklist(tomorrow,routines).filter(e=>!e.skipped&&!e.completed)
                .map(e=>({...e,time:store.reminderAt(e.routine,e.date)})).sort((a,b)=>(a.time??Infinity)-(b.time??Infinity));
            if(planned.length) {
                const next=el('section','sr-card sr-feature');
                next.append(el('h2','','내일 할 루틴 '+planned.length+'개'));
                for (const e of planned.slice(0,3)) next.append(el('p','sr-name',fastingTitle(e.routine)+' · '+(clockLabel(e.time,e.date)||t(cues[e.routine.cue][0]))));
                next.append(button('내일 보기',()=>setDate(tomorrow),'sr-text'));main.append(next);
            }
        }
        main.append(goalCard());
        if (routines.length) {
            main.append(conditionHistory(today));
            const card=el('section','sr-card');
            const b=button('루틴 관리',()=>{manage=!manage;render();},'sr-manage'); b.setAttribute('aria-expanded',String(manage));card.append(b);
            if(manage) for(const r of routines){
                const item=button('',()=>navigate('detail',r.id),'sr-manage-item');
                item.append(routineTile(r,'sr-tile-sm'),el('span','sr-name',r.name));card.append(item);
            }
            main.append(card);
        }
        main.append(el('p','sr-foot','루틴과 기록은 이 브라우저에 저장돼요.'));
    }
    function shiftRecords() {
        const report=store.shiftReport(cursor);
        const card=el('section','sr-card sr-feature');
        card.append(el('h2','','최근 30일'),el('p','sr-foot',dayTitle(C.addDays(cursor, -29))+' – '+dayTitle(cursor)));
        const comparable=[];
        for(const [kind,group] of Object.entries(report)){
            const section=el('div','sr-insight');
            const head=el('div','sr-feature-title');
            head.append(el('strong','',kindLabels[kind]),el('span','sr-foot',group.scheduled?
                message('달성률 {n}%',{n:Math.round(group.done/group.scheduled*100)}):t('기록 없음')));
            const bar=el('progress');bar.max=Math.max(1,group.scheduled);bar.value=group.done;
            bar.setAttribute('aria-label',t(kindLabels[kind])+' '+summary(group.done,group.scheduled,0));
            section.append(head,bar);
            if(group.scheduled) {
                comparable.push({kind,rate:group.done/group.scheduled});
                section.append(el('small','sr-foot',summary(group.done,group.scheduled,0)));
            }
            if(group.conditions.length){
                const counts=C.conditions.map(key=>[key,group.conditions.filter(value=>value===key).length]).filter(([,count])=>count);
                section.append(el('p','sr-foot',counts.map(([key,n])=>message('{name} · {n}회',{name:t(conditionLabels[key]),n})).join(' / ')));
            }
            card.append(section);
        }
        comparable.sort((a,b)=>b.rate-a.rate);
        if(comparable.length>1 && comparable[0].rate>comparable[1].rate)card.append(el('p','sr-guide',message('{shift}에 가장 자주 실천했어요.',{shift:t(kindLabels[comparable[0].kind])})));
        main.append(card);
    }
    function records() {
        const switcher=el('div','sr-tabs');
        for (const [id,title] of [['week','주별'],['month','월별'],['shift','교대별']]) {
            const b=button(title,()=>{period=id;if(id==='shift' && cursor>C.today())cursor=C.today();render();});b.setAttribute('aria-pressed',String(period===id));switcher.append(b);
        }
        main.append(switcher);
        if(period==='shift'){shiftRecords();return;}
        const routines=store.list();if(!routines.length){main.append(el('p','sr-empty','아직 기록할 루틴이 없어요.'));return;}
        const weekly=period==='week', keys=weekly?C.week(cursor):C.month(cursor);
        const chart=el('section','sr-card sr-chart');
        const move=n=>{cursor=weekly?C.addDays(cursor,7*n):C.addMonths(cursor,n);render();};
        chart.append(pager(weekly?dayTitle(keys[0])+' – '+dayTitle(keys.at(-1)):monthTitle(cursor),()=>move(-1),()=>move(1),null,weekly?'주':'달'));
        let shown=routines;
        if (!weekly) {
            if (!routines.some(r=>r.id===recordId)) recordId=routines[0].id;
            const filter=choices('루틴 선택',Object.fromEntries(routines.map(r=>[r.id,r.name])),recordId,id=>{recordId=id;render();});
            for(const [id,chip] of filter.buttons){
                const name=routines.find(r=>r.id===id).name;chip.setAttribute('data-no-i18n','');chip.textContent=name;
            }
            chart.append(filter.group);
            shown=routines.filter(r=>r.id===recordId);
        }
        const rows=store.records(keys,shown);
        const states=rows.flatMap(r=>r.days);
        const done=states.filter(x=>x==='complete').length, pending=states.filter(x=>x==='pending').length, skipped=states.filter(x=>x==='skipped').length;
        if(done+pending+skipped)chart.append(el('p','sr-foot',summary(done,done+pending,skipped)));
        if (weekly) {
            const matrix=el('table','sr-matrix'), head=el('thead'), heading=el('tr');
            heading.append(el('th','sr-routine-col','루틴'));
            const labels=weekdays(), titles=keys.map(dayTitle);
            keys.forEach((k,i)=>{const th=el('th','',labels[i]);th.append(el('small','',String(Number(k.slice(-2)))));heading.append(th);});
            head.append(heading);matrix.append(head);
            const body=el('tbody');
            for(const row of rows) {
                const tr=el('tr');tr.dataset.tint=cues[row.routine.cue][1];
                const name=el('th');name.scope='row';
                const nameWrap=el('div','sr-matrix-name');
                const nameText=el('span','sr-name',row.routine.name);
                nameWrap.append(routineTile(row.routine,'sr-tile-xs'),nameText);
                name.append(nameWrap);tr.append(name);
                row.days.forEach((s,i)=>{const td=el('td');td.append(markNode(s,'✓'),el('span','sr-reader',titles[i]+' '+t(marks[s])));tr.append(td);});
                body.append(tr);
            }
            matrix.append(body);chart.append(matrix);
        } else {
            const grid=el('div','sr-month'), row=rows[0];grid.dataset.tint=cues[row.routine.cue][1];
            weekdays().forEach(d=>grid.append(el('small','',d)));
            for(let i=0;i<dates(keys[0]).getUTCDay();i++)grid.append(el('span'));
            row.days.forEach((s,i)=>{const cell=el('div','sr-month-day sr-cell-'+s);
                cell.append(el('span','',String(Number(keys[i].slice(-2)))),markNode(s,'✓'),el('span','sr-reader',marks[s]));grid.append(cell);});
            chart.append(grid);
        }
        const legend=el('div','sr-legend');Object.entries(marks).forEach(([key,name])=>{const i=el('span');i.append(markNode(key),document.createTextNode(t(name)));legend.append(i);});
        main.append(chart,legend);
    }
    function goalEditor() {
        const old = store.getGoal(), form = el('form','sr-goal-editor');
        const top = el('div','sr-goal-line');
        const flag = el('span','sr-goal-flag','⚑'), count = el('span','sr-foot');
        flag.setAttribute('aria-hidden','true');
        top.append(flag,el('h2','','목표 이름을 정해 주세요'),count);
        const field = el('div','sr-goal-box'), name = el('input');
        name.value = old?.title ?? t('나의 루틴 목표');
        name.required = true;
        name.placeholder = t('목표 이름');
        name.setAttribute('aria-label',t('목표 이름'));
        const clear = button('×',()=>{name.value=''; update(); name.focus();},'sr-goal-clear','목표 이름 지우기');
        field.append(name,clear);
        const dateRow = el('label','sr-goal-box sr-goal-date'), date = el('input'), caption = el('strong');
        date.type='date'; date.required=true;
        date.value=old?.date ?? C.addDays(C.today(),30);
        date.min=date.value < C.today() ? date.value : C.today();
        date.setAttribute('aria-label',t('목표일'));
        dateRow.append(el('strong','','목표일'),caption,icon('next'),date);
        const notify = el('label','sr-goal-box sr-goal-notify'), toggle = el('input'), desc = el('span');
        toggle.type='checkbox'; toggle.checked=!!old?.reminder;
        toggle.setAttribute('role','switch');
        const bell = el('span','sr-goal-bell');
        bell.setAttribute('aria-hidden','true');
        bell.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M5 10a7 7 0 0114 0v4l2 3H3l2-3zM10 20q2 2 4 0"/><path class="sr-slash" d="M3 3l18 18"/></svg>';
        desc.append(el('strong','','D-day 알림'),el('small','sr-foot','목표일에 웹을 보고 있을 때 알려드려요.'));
        notify.append(bell,desc,toggle);
        const timeRow=el('label','sr-goal-box'),time=el('input');
        time.type='time'; time.value=old?.reminder || '19:00';
        timeRow.append(el('strong','','알림 시간'), time);
        const preview=el('div','sr-goal-box sr-goal-preview'), copy=el('div','sr-goal-copy');
        const text=el('strong','sr-name'), detail=el('small','sr-foot'), badge=el('strong','sr-goal-day');
        copy.append(text,detail);
        preview.append(routineTile('target','sr-tile-lg'),copy,badge);
        const save=el('button','sr-primary','목표 저장'); save.type='submit';
        const footer=el('div','sr-goal-save');footer.append(save);
        function update() {
            const chars = C.goalCharacters(name.value);
            name.value=chars.join('');
            count.textContent=chars.length+' / 80';
            clear.hidden=!name.value;
            text.textContent=name.value.trim() || t('목표 이름');
            timeRow.hidden=!toggle.checked; time.required=toggle.checked;
            save.disabled=!name.value.trim() || !date.value;
            const d=date.value ? dates(date.value) : null;
            const options={year:'numeric',month:'long',day:'numeric',timeZone:'UTC'};
            caption.textContent=d ? (language()==='ko'
                ? d.toLocaleDateString(locale(),options)+' ('+d.toLocaleDateString(locale(),{weekday:'short',timeZone:'UTC'})+')'
                : d.toLocaleDateString(locale(),{...options,weekday:'short'})) : '';
            detail.textContent=d ? d.toLocaleDateString(locale(),options) : '';
            const days=d ? Math.round((d - dates(C.today()))/86400000) : 0;
            badge.textContent=!d?'':days===0?'D-day':days>0?'D−'+days:'D+'+Math.abs(days);
        }
        name.oninput=e=>{if(!e.isComposing)update();};
        name.oncompositionend=update;
        date.onchange=toggle.onchange=update;
        form.append(top,el('p','sr-foot','작은 루틴에서 목표일까지 남은 날을 확인해요.'),field,dateRow,notify,timeRow,
            el('h3','sr-foot','작은 루틴 미리보기'),preview);
        form.onsubmit=event=>{
            event.preventDefault();
            const reminder=toggle.checked ? time.value : null;
            if (reminder && (date.value!==old?.date || reminder!==old?.reminder) &&
                Date.parse(date.value+'T'+reminder+':00+09:00')<=Date.now()) {
                notice.textContent=t('지나지 않은 알림 시간을 선택해 주세요.');return;
            }
            takeAction(()=>{store.setGoal({title:name.value,date:date.value,done:old?.done,reminder});finishEditing();});
        };
        if(old)form.append(button('목표 삭제',()=>ask('목표를 삭제할까요?',null,()=>{store.setGoal(null);finishEditing();}),'sr-danger'));
        form.append(footer);main.append(form);update();
    }
    function recommendedRow(title, subtitle, artwork, action, added = false, showArrow = false) {
        const row = button('', action, 'sr-recommendation', title);
        const copy = el('span', 'sr-recommendation-copy');
        copy.append(el('strong', 'sr-name', t(title)), el('small', 'sr-foot', subtitle));
        const badge = el('span', added ? 'sr-added-badge' : 'sr-recommendation-action');
        badge.setAttribute('aria-hidden', 'true');
        badge.append(icon(added ? 'check' : showArrow ? 'next' : 'add'));
        if (added) {
            badge.append(document.createTextNode(t('추가됨')));
            row.disabled = true;
            row.setAttribute('aria-label', t(title)+' · '+t('추가됨'));
        }
        row.append(routineTile(artwork, 'sr-tile-lg'), copy, badge);
        return row;
    }
    function addChooser() {
        const routines = store.list();
        const custom = button('', () => navigate('create'), 'sr-custom', '직접 입력하기');
        custom.append(icon('edit'), el('span', '', '직접 입력하기'), el('small', 'sr-foot', '예: 물 한 잔 마시기'));
        const filters = choices('추천 루틴', {all:'전체', before:'출근 전', after:'퇴근 후', sleep:'잠들기 전', health:'건강'}, addFilter, key => {
            addFilter = key;
            renderSections();
        });
        filters.group.classList.add('sr-add-filters');
        filters.group.querySelector('legend').classList.add('sr-reader');
        main.append(el('h2', 'sr-add-title', '어떤 루틴을 만들어 볼까요?'), custom);
        if(chains) {
            const chain = button('',()=>navigate('chain'),'rc-open','이어서 하기');
            const label = el('span','','이어서 하기');
            label.append(el('small','','하나를 마치면 다음 할 일을 알려드려요'));
            chain.append(label); main.append(chain);
        }
        main.append(filters.group);
        const sections = el('div', 'sr-add-sections');
        main.append(sections);
        function renderSections() {
            sections.replaceChildren();
            if (addFilter === 'all' || addFilter === 'health') {
                const goal = store.getGoal();
                const card = el('section', 'sr-card sr-feature');
                card.append(el('h2', '', '목표'), recommendedRow(goal?.title || '나의 루틴 목표', '목표일 · D-day', 'target', () => navigate('goal', 'add'), false, true));
                sections.append(card);
            }
            const visible = C.presets.filter(preset => ({
                all: true, before: preset.cue === 'beforeLeaving' || preset.cue === 'beforeWork',
                after: preset.cue === 'afterWork', sleep: preset.cue === 'beforeBed', health: preset.purpose === 'habit'
            })[addFilter]);
            for (const [isBeforeBed, heading] of [[false, '출근 · 퇴근'], [true, '잠들기 전']]) {
                const group = visible.filter(preset => (preset.cue === 'beforeBed') === isBeforeBed);
                if (!group.length) continue;
                const card = el('section', 'sr-card sr-feature');
                card.append(el('h2', '', heading));
                for (const preset of group) {
                    const added = routines.some(routine => !routine.fasting && [preset.name, t(preset.name)].includes(routine.name));
                    card.append(recommendedRow(preset.name, t(schedules[preset.schedule])+' · '+t(cues[preset.cue][0]), preset.emoji, () => navigate('create', preset.name), added));
                }
                sections.append(card);
            }
            if (addFilter === 'all' || addFilter === 'health') {
                const card = el('section', 'sr-card sr-feature');
                card.append(el('h2', '', '타이머'), recommendedRow('간헐적 단식', '단식·식사 시간 보기', 'timer', () => navigate('create', 'fasting')));
                sections.append(card);
            }
        }
        renderSections();
    }
    function editor(editing) {
        const original=editing?store.list().find(r=>r.id===itemId):null;
        if(editing&&!original){main.append(el('p','sr-empty','이 루틴이 삭제됐어요.'));return;}
        const preset = editing ? null : C.presets.find(item => item.name === itemId);
        const usedFasts = new Set(store.list().filter(r => r.id !== original?.id && r.fasting).map(r => r.fasting.defaultHours ?? r.fasting.hours));
        const preferredHours = [16, 12, 14].find(hours => !usedFasts.has(hours)) || 16;
        const initialHours = original?.fasting?.defaultHours || original?.fasting?.hours || preferredHours;
        const fasting = Boolean(original?.fasting || itemId === 'fasting');
        const form=el('form','sr-editor');
        const identity=el('section','sr-card sr-feature'), repeat=el('section','sr-card sr-feature'), timing=el('section','sr-card sr-feature');
        const nameLabel=el('label','sr-field','루틴 이름'), name=el('input');
        name.required=true;name.maxLength=80;name.placeholder=t('예: 출근 전 사원증 챙기기');
        name.value=original?.name || (preset ? t(preset.name) : fasting ? fastingName(initialHours) : '');
        nameLabel.append(name);
        let selectedIcon=original?resolveIconKey(original):preset?resolveIconKey(preset):'sprout';
        let emoji=original?.emoji||preset?.emoji||null;
        if (selectedIcon === 'sunglasses' && emoji === '🌱') emoji = iconToEmoji.sunglasses;
        const iconToggle = button('', () => {
            icons.group.hidden = !icons.group.hidden;
            iconToggle.setAttribute('aria-expanded', String(!icons.group.hidden));
        }, 'sr-current-icon', '루틴 아이콘');
        iconToggle.setAttribute('aria-expanded','false');
        function showIcon() { iconToggle.replaceChildren(routineTile(selectedIcon || emoji || 'sprout', 'sr-tile-lg')); }
        const icons=choices('루틴 아이콘',pickerIconLabels,selectedIcon,key=>{selectedIcon=key;emoji=iconToEmoji[key]||null;showIcon();},true);
        icons.group.hidden = true;
        showIcon();
        if(original&&!resolveIconKey(original)&&original.emoji){
            const existing=button('',()=>{
                selectedIcon=null;emoji=original.emoji;icons.select(null);showIcon();
                existing.setAttribute('aria-pressed','true');
            },'', '현재 아이콘');
            existing.append(routineTile(original.emoji,'sr-tile-picker'));
            existing.setAttribute('aria-pressed','true');
            icons.group.querySelector('.sr-chips').prepend(existing);
            for(const chip of icons.buttons.values())chip.addEventListener('click',()=>existing.setAttribute('aria-pressed','false'));
        }
        const nameRow = el('div', 'sr-editor-identity');
        if (fasting) nameRow.append(routineTile('timer', 'sr-tile-lg'));
        else nameRow.append(iconToggle);
        nameRow.append(nameLabel);
        identity.append(nameRow, icons.group);
        const planned=el('p','sr-foot');
        let chosenCue=original?.cue||preset?.cue||'anytime';
        function chooseCue(key) {chosenCue=key;updateCues();}
        const cueChoices=choices('세부 시간대',Object.fromEntries(Object.entries(cues).map(([key,[title]])=>[key,title])),chosenCue,chooseCue);
        const slotChoices=choices('언제 할까요?',slotLabels,'allDay',slot=>chooseCue(C.slots[slot][0]));
        const schedule=choices('반복',schedules,original?.schedule||preset?.schedule||'daily',()=>{
            if(schedule.value==='offDays' && C.slots.workMeal.includes(chosenCue))chosenCue='anytime';
            showRule();updateCues();
        });
        // Chosen weekdays use ISO numbers (Monday 1 … Sunday 7) so every app reads the same days.
        let chosenDays=new Set(original?.weekdays||[C.isoWeekday(C.today())]);
        const dayGroup=el('fieldset','sr-choice');dayGroup.append(el('legend','sr-field','반복할 요일'));
        const dayChips=el('div','sr-chips sr-weekdays');dayGroup.append(dayChips);
        [1,2,3,4,5,6,7].forEach(day=>{
            const label=weekdayName(day), chip=button(label,()=>{
                if(chosenDays.has(day)&&chosenDays.size>1)chosenDays.delete(day);else chosenDays.add(day);
                chip.setAttribute('aria-pressed',String(chosenDays.has(day)));updateCues();
            },'',label);
            chip.setAttribute('aria-pressed',String(chosenDays.has(day)));dayChips.append(chip);
        });
        const goal=choices('일주일 목표',Object.fromEntries([1,2,3,4,5,6].map(n=>[String(n),message('주 {n}회',{n})])),String(original?.timesPerWeek||3),()=>updateCues());
        const goalHint=el('p','sr-foot','원하는 날 골라서 해요. 못 한 날도 빠진 날로 세지 않아요.');goal.group.append(goalHint);
        function showRule(){dayGroup.hidden=schedule.value!=='weekdays';goal.group.hidden=schedule.value!=='weekly';}
        const rule=()=>({weekdays:[...chosenDays].sort(),timesPerWeek:Number(goal.value)});
        showRule();
        function updateCues() {
            const slot=Object.keys(C.slots).find(key=>C.slots[key].includes(chosenCue))||'allDay';
            slotChoices.select(slot);slotChoices.buttons.get('workMeal').disabled=schedule.value==='offDays';
            cueChoices.select(chosenCue);
            for(const [key,chip] of cueChoices.buttons)chip.hidden=!C.slots[slot].includes(key);
            cueChoices.group.hidden=C.slots[slot].length<2;
            planned.textContent=message('이번 달 {n}일 예정',{n:store.plannedDays(C.today(),schedule.value,chosenCue,original?.startDate,rule())});
        }
        repeat.append(schedule.group,dayGroup,goal.group,planned);
        const reminderLabel=el('label','sr-remind-toggle'), reminderOn=el('input');
        reminderOn.type='checkbox';reminderOn.checked=Boolean(original?.reminder);
        reminderLabel.append(reminderOn,el('span','','알림 사용'));
        const timeLabel=el('label','sr-field','알림 시간'),time=el('input');
        time.type='time';time.value=original?.reminder||'08:30';timeLabel.append(time);
        const reminderHint=el('p','sr-foot','웹이 열려 있을 때 알려드려요.');
        function showReminder() { timeLabel.hidden=reminderHint.hidden=!reminderOn.checked;time.required=reminderOn.checked&&!fasting; }
        reminderOn.onchange=showReminder;
        timing.append(slotChoices.group,cueChoices.group,reminderLabel,timeLabel,reminderHint);
        const hoursLabel=el('label','sr-field','단식 시간'),hours=el('input');
        hours.type='number';hours.min='1';hours.max='23';hours.value=String(initialHours);
        hours.disabled=Boolean(original?.fasting?.startedAt);hoursLabel.append(hours);
        if (fasting) {
            const descriptions = Object.fromEntries(fastingHours.map(value => [value, value+':'+(24-value)]));
            const plans = choices('단식 시간', descriptions, String(initialHours), value => { hours.value=value; updateHours(); });
            for (const [value, chip] of plans.buttons) chip.disabled = hours.disabled || usedFasts.has(Number(value));
            const duration = el('p', 'sr-foot');
            let autoName = fastingName(initialHours);
            function updateHours() {
                const value = Number(hours.value);
                plans.select(String(value));
                if (!Number.isInteger(value) || value < 1 || value > 23) { duration.textContent=''; return; }
                const updatedName = fastingName(value);
                if (name.value === autoName) name.value = updatedName;
                autoName = updatedName;
                duration.textContent = message('단식 {fast}시간 · 식사 {eat}시간', {fast:value, eat:24-value});
            }
            hours.oninput = updateHours;
            hours.required = true;
            identity.append(plans.group, hoursLabel, duration);
            updateHours();
        } else {
            updateCues();
            showReminder();
        }
        const submit=el('button','sr-primary',editing?'저장':'추가');submit.type='submit';
        form.append(identity);
        if (!fasting) form.append(repeat, timing);
        let step=0;
        const guided=!editing&&!fasting;
        const previous=button('이전',()=>showStep(step-1),'sr-text');
        const phase=el('strong','sr-foot');
        function showStep(index) {
            step=index;
            [identity,repeat,timing].forEach((section,i)=>section.hidden=i!==step);
            previous.hidden=!step;
            phase.textContent=(step+1)+' / 3  '+t(['루틴 이름','반복할 날','시간과 알림'][step]);
            submit.textContent=t(step<2?'다음':'추가');
            main.scrollTop=0;
        }
        if(guided) { form.prepend(phase);form.append(previous);showStep(0); }
        form.append(submit);
        form.onsubmit=event=>{event.preventDefault();
            if(guided && step<2){showStep(step+1);return;}
            takeAction(()=>{
            const draft={name:name.value,icon:emoji || original ? selectedIcon : null,emoji, purpose:original?.purpose || preset?.purpose || 'habit', schedule:schedule.value, cue:chosenCue,reminder:!fasting&&reminderOn.checked?time.value:null, ...rule()};
            if(original)draft.id=original.id;
            if(fasting){draft.fasting={hours:Number(hours.value)};draft.icon='timer';draft.emoji='⏳';draft.schedule='daily';draft.cue='anytime';draft.purpose='habit';}
            store.save(draft);finishEditing();
        });};
        main.append(form);
    }
    function detail() {
        const r=store.list().find(v=>v.id===itemId);
        if(!r){main.append(el('p','sr-empty','이 루틴이 삭제됐어요.'));return;}
        const day=occurrence||selected;
        const e=store.checklist(selected).find(v=>v.routine.id===r.id && v.date===day) || store.checklist(day).find(v=>v.routine.id===r.id && v.date===day);
        const card=el('section','sr-card sr-detail');
        const detailHead=el('div','sr-detail-head');
        detailHead.append(routineTile(r,'sr-tile-lg'),el('div','',undefined));
        detailHead.lastChild.append(el('h2','sr-name',fastingTitle(r,r.fasting && !r.fasting.startedAt ? store.fastingPlan(r).hours : r.fasting?.hours)),el('p','sr-secondary',[repeatLabel(r),t(cues[r.cue][0]),r.reminder].filter(Boolean).join(' · ')));
        card.append(detailHead);
        if(r.fasting && (!occurrence || day===C.today())) {
            const running=r.fasting.startedAt;
            if(running){const end=new Date(new Date(running).getTime()+r.fasting.hours*3600000);card.append(el('p','','종료 예정 '+end.toLocaleString(locale(),{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'})));}
            card.append(running ? button('단식 종료',()=>endFast(r),'sr-primary')
                : button('단식 시작하기',()=>takeAction(()=>{store.setFasting(r.id,true);render();}),'sr-primary'));
        }
        if(e&&day<=C.today()) {
            if(!e.skipped)card.append(button(e.completed?'완료 취소':'완료하기',()=>takeAction(()=>{store.setCompleted(r.id,e.date,!e.completed);render();}),'sr-primary'));
            if(!e.completed&&!r.fasting)card.append(button(e.skipped?'다시 하기':'이날 쉬기',()=>takeAction(()=>{store.setSkipped(r.id,e.date,!e.skipped);render();}),'sr-text'));
        }
        card.append(button('기록 보기',()=>{period='month';recordId=r.id;cursor=day;navigate('records');},'sr-text'));
        main.append(card);
        const actions=el('div','sr-actions');actions.append(button('루틴 편집',()=>navigate('edit',r.id,day),'sr-text'),button('루틴 삭제',()=>deleteRoutine(r),'sr-danger'));main.append(actions);
    }
    function render() {
        if(!dialog.open)return;
        const focus=document.activeElement?.dataset?.routine;
        const titles={chain:'이어서 하기',home:'작은 루틴',records:'루틴 기록',add:'루틴 추가',create:'루틴 설정',edit:'루틴 편집',detail:'루틴 상세',goal:'목표 설정',fastGoals:'근무별 설정',fastTime:'마지막 식사 시간'};
        dialog.dataset.page=page;
        header.replaceChildren(page==='add' ? button('닫기', back, 'sr-close-new') : iconButton('back','뒤로 가기',back));
        const title=el('h1',page==='home'?'sr-home-title':'',titles[page]);title.id='sr-title';title.tabIndex=-1;header.append(title);
        const tools=el('div','sr-tools');
        if(page==='home'){
            const charts=iconButton('records','루틴 기록',()=>{cursor=selected;period='week';navigate('records');},'sr-record-btn');
            tools.append(charts,iconButton('add','루틴 추가',openAdd,'sr-add'));
        }
        header.append(tools); main.replaceChildren();
        if(page==='home')home();else if(page==='chain' && chains)chains.editor(main,itemId,()=>{
            selected=C.today(); followsToday=true;
            if(itemId)back();else history.go(-2);
        });else if(page==='records')records();else if(page==='detail')detail();else if(page==='goal')goalEditor();else if(page==='fastGoals'||page==='fastTime')fastingEditor();else if(page==='add')addChooser();else editor(page==='edit');
        updateFastingClocks();
        if(focus) [...main.querySelectorAll('[data-routine]')].find(b=>b.dataset.routine===focus)?.focus({preventScroll:true});
    }
    function refresh() {
        if (!dialog.open) refreshMenuCaption();
        if(!dialog.open || document.hidden || confirmation?.open || ['add','chain','create','edit','goal','fastGoals','fastTime'].includes(page))return;
        if(followsToday)selected=C.today();render();
    }
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('work:roster-changed', () => { refresh(); tickReminders(); });
    window.addEventListener('storage',e=>{if (!e.key || e.key.startsWith(C.storageKey+':') || e.key.startsWith('shift_overrides_') || e.key==='shift_active_group' || e.key==='shift_salary_config_master')refresh();});
    let startTouch,skipClickSurface=null,ignoreClickUntil=0;
    main.addEventListener('touchstart',event=>{
        startTouch=null;
        if(!['home','records'].includes(page) || event.touches.length!==1 || event.target.closest('input,select'))return;
        const {clientX:x,clientY:y}=event.touches[0];
        const row=event.target.closest('.sr-row');
        if (page==='home' && !row && !event.target.closest('.sr-strip')) return;
        if(x>28 && x<innerWidth-28)startTouch={x,y,row};
    },{passive:true});
    main.addEventListener('touchcancel',()=>{startTouch=null;});
    main.addEventListener('touchend',event=>{
        if(!startTouch)return;
        const p=event.changedTouches[0],dx=p.clientX-startTouch.x,dy=p.clientY-startTouch.y;
        const row=startTouch.row;
        startTouch=null;
        if(Math.abs(dx)<55 || Math.abs(dx)<Math.abs(dy)*1.6)return;
        const step=dx<0?1:-1;
        if(page==='records' && period==='shift')return;
        skipClickSurface=row?'.sr-row':page==='home'?'.sr-strip':'.sr-chart';
        ignoreClickUntil=performance.now()+400;
        if(row){toggleQuick(row,dx<0);return;}
        if(page==='home')setDate(C.addDays(selected,7*step));
        else if(page==='records'){cursor=period==='week'?C.addDays(cursor,7*step):C.addMonths(cursor,step);render();}
    },{passive:true});
    main.addEventListener('click',event=>{
        if(skipClickSurface && performance.now()<ignoreClickUntil && event.target.closest(skipClickSurface)){
            event.preventDefault();event.stopPropagation();
        }
    },true);
    const reminderBanner=el('aside','sr-reminder-banner');
    reminderBanner.hidden=true;reminderBanner.setAttribute('role','alert');
    function tickReminders(){
        if(document.hidden)return;
        let due;
        try{
            due=store.dueReminders();
            if(localStorage.getItem(C.storageKey+':checkout')==='on'){
                const day=store.shiftContext(C.today()).checkInDate;
                const seen=C.storageKey+':checkout-seen';
                if(day && !store.getCondition(day) && localStorage.getItem(seen)!==day) {
                    localStorage.setItem(seen,day);
                    due.push({name:t('오늘 근무는 어떠셨나요?')});
                }
            }
        }catch{return;}
        if(!due.length)return;
        reminderBanner.replaceChildren(el('strong','','루틴 알림'),el('span','sr-name',due.map(r=>r.name).join(' · ')),button('닫기',()=>{reminderBanner.hidden=true;}));
        (dialog.open?dialog:document.body).append(reminderBanner);reminderBanner.hidden=false;
    }
    document.addEventListener('visibilitychange',tickReminders);
    window.setInterval(tickReminders,30000);
    tickReminders();
    window.setInterval(()=>{if(dialog.open)refresh();},60000);
    if(document.readyState==='complete')receiveLink();else window.addEventListener('load',receiveLink,{once:true});
})();
