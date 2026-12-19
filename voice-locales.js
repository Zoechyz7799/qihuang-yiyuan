(function () {
  'use strict';

  // Chinese source cue followed by the spoken versions in English, Japanese and Korean.
  const cues = [
    ['坐在稳定的椅子上，双脚平放地面。准备开始', 'Sit on a stable chair with both feet flat on the floor. Get ready.', '安定した椅子に座り、両足を床につけて準備しましょう。', '흔들리지 않는 의자에 앉아 두 발을 바닥에 붙이고 준비하세요.'],
    ['请给身体留出足够的活动空间。准备开始', 'Make sure you have enough room to move. Get ready.', '十分に動けるスペースを確保して、準備しましょう。', '몸을 움직일 공간을 충분히 확보하고 준비하세요.'],
    ['缓缓放下双手，回到自然呼吸', 'Slowly lower both hands and return to your natural breathing.', '両手をゆっくり下ろし、自然な呼吸に戻しましょう。', '두 손을 천천히 내리고 자연스러운 호흡으로 돌아오세요.'],
    ['放松肩膀，保持自然呼吸。准备好，我们一起慢慢开始', 'Relax your shoulders and breathe naturally. When you are ready, let’s start slowly.', '肩の力を抜き、自然に呼吸しましょう。準備ができたら、ゆっくり始めます。', '어깨 힘을 빼고 자연스럽게 호흡하세요. 준비되면 천천히 시작해요.'],
    ['稍作休息，准备下一式', 'Take a short break and get ready for the next movement.', '少し休んで、次の動きに備えましょう。', '잠깐 쉬고 다음 동작을 준비하세요.'],
    ['松肩，回到舒适的起始位置', 'Relax your shoulders and return to a comfortable starting position.', '肩の力を抜き、楽な開始姿勢に戻りましょう。', '어깨 힘을 빼고 편안한 시작 자세로 돌아오세요.'],
    ['两手缓缓来到胸前，轻轻合掌', 'Slowly bring your hands to your chest and touch your palms lightly.', '両手をゆっくり胸の前に運び、手のひらを軽く合わせましょう。', '두 손을 천천히 가슴 앞으로 가져와 손바닥을 가볍게 맞대세요.'],
    ['保持肩膀放松，手掌轻合', 'Keep your shoulders relaxed and your palms lightly together.', '肩の力を抜いたまま、手のひらを軽く合わせます。', '어깨 힘을 뺀 채 손바닥을 가볍게 맞대세요.'],
    ['两手回到胸前', 'Bring both hands back in front of your chest.', '両手を胸の前に戻しましょう。', '두 손을 가슴 앞으로 되돌리세요.'],
    ['双臂慢慢向两侧展开', 'Slowly open both arms out to the sides.', '両腕をゆっくり左右に開きましょう。', '양팔을 천천히 양옆으로 펼치세요.'],
    ['保持两侧舒展，手腕与肩同高', 'Keep both arms extended, with your wrists at shoulder height.', '両腕を広げたまま、手首を肩の高さに保ちましょう。', '양팔을 펼친 채 손목을 어깨 높이에 두세요.'],
    ['缓缓收回双手', 'Slowly bring both hands back in.', '両手をゆっくり引き戻しましょう。', '두 손을 천천히 몸 쪽으로 가져오세요.'],
    ['双手准备向上托举', 'Get ready to lift both hands.', '両手を上に持ち上げる準備をしましょう。', '두 손을 위로 들어 올릴 준비를 하세요.'],
    ['双掌慢慢举到头顶上方', 'Slowly lift both palms above your head.', '両手のひらをゆっくり頭の上まで持ち上げましょう。', '두 손바닥을 천천히 머리 위로 들어 올리세요.'],
    ['舒适伸展，保持坐稳', 'Stretch comfortably and stay steady in your seat.', '安定して座ったまま、楽な範囲で伸びましょう。', '안정적으로 앉은 채 편안한 범위에서 뻗으세요.'],
    ['舒适伸展，站姿可轻提脚跟', 'Stretch comfortably. If standing, you may lift your heels slightly.', '楽な範囲で伸びましょう。立っている場合は、かかとを軽く上げても構いません。', '편안한 범위에서 뻗으세요. 서 있다면 뒤꿈치를 살짝 들어도 됩니다.'],
    ['脚跟轻落，双手缓缓收回', 'Lower your heels gently and slowly bring both hands back in.', 'かかとをそっと下ろし、両手をゆっくり戻しましょう。', '뒤꿈치를 살며시 내리고 두 손을 천천히 거두세요.'],
    ['一手向上伸展，另一手轻放身后', 'Reach one hand up and rest the other lightly behind you.', '片手を上に伸ばし、反対の手は背中側に軽く添えましょう。', '한 손을 위로 뻗고 다른 손은 등 뒤에 가볍게 두세요.'],
    ['放松回正，准备换侧', 'Relax, return to centre and get ready to switch sides.', '力を抜いて正面に戻り、反対側の準備をしましょう。', '힘을 빼고 정면으로 돌아와 반대쪽을 준비하세요.'],
    ['换另一侧向上伸展', 'Switch sides and reach up with the other hand.', '反対の手を上に伸ばしましょう。', '반대쪽 손을 위로 뻗으세요.'],
    ['缓缓回到正中', 'Slowly return to centre.', 'ゆっくり中央に戻りましょう。', '천천히 가운데로 돌아오세요.'],
    ['一脚前出成舒适弓步，双臂前后牵引', 'Step forward into a comfortable lunge and reach one arm forward and the other back.', '片足を前に出して無理のない弓歩になり、腕を前後に伸ばしましょう。', '한 발을 앞으로 내디뎌 편안한 런지 자세를 취하고 양팔을 앞뒤로 뻗으세요.'],
    ['换侧弓步，缓缓转动双臂', 'Switch your lunge and slowly rotate both arms.', '反対側の弓歩に移り、両腕をゆっくり回しましょう。', '반대쪽 발로 런지 자세를 바꾸고 양팔을 천천히 돌리세요.'],
    ['双手来到胸前，松肩', 'Bring both hands to your chest and relax your shoulders.', '両手を胸の前に運び、肩の力を抜きましょう。', '두 손을 가슴 앞으로 가져오고 어깨 힘을 빼세요.'],
    ['双掌缓缓向前推开', 'Slowly press both palms forward.', '両手のひらをゆっくり前に押し出しましょう。', '두 손바닥을 천천히 앞으로 밀어 보세요.'],
    ['保持舒适的前伸', 'Hold a comfortable forward reach.', '無理のない位置で、腕を前に伸ばしたまま保ちましょう。', '편안한 범위에서 앞으로 뻗은 자세를 유지하세요.'],
    ['缓缓收回双掌', 'Slowly draw both palms back.', '両手のひらをゆっくり引き戻しましょう。', '두 손바닥을 천천히 몸 쪽으로 가져오세요.'],
    ['一手绕到头后，另一手轻贴背部', 'Circle one hand behind your head and rest the other lightly against your back.', '片手を頭の後ろに回し、もう片方の手は背中に軽く添えましょう。', '한 손을 머리 뒤로 돌리고 다른 손은 등에 가볍게 대세요.'],
    ['松肩回正，准备换侧', 'Relax your shoulders, face forward and get ready to switch sides.', '肩の力を抜いて正面に戻り、反対側の準備をしましょう。', '어깨 힘을 빼고 정면으로 돌아와 반대쪽을 준비하세요.'],
    ['换侧缓缓绕臂', 'Switch sides and circle the arm slowly.', '反対側の腕をゆっくり回しましょう。', '반대쪽 팔을 천천히 돌리세요.'],
    ['轻轻放下双臂', 'Gently lower both arms.', '両腕をそっと下ろしましょう。', '양팔을 부드럽게 내리세요.'],
    ['双脚适当分开，双臂展开', 'Set your feet comfortably apart and open both arms.', '両足を無理のない幅に開き、両腕を広げましょう。', '두 발을 편안한 너비로 벌리고 양팔을 펼치세요.'],
    ['缓缓屈膝，双掌下按，呼气可轻发嗨音', 'Slowly bend your knees and press both palms down. A soft “ha” as you breathe out is optional.', '膝をゆっくり曲げ、両手のひらを下に押しましょう。息を吐くとき、軽く「ハー」と声を出しても構いません。', '무릎을 천천히 굽히고 두 손바닥을 아래로 누르세요. 숨을 내쉴 때 가볍게 “하” 소리를 내도 됩니다.'],
    ['稳定重心，保持舒适幅度', 'Keep your balance and stay within a comfortable range.', 'バランスを保ち、無理のない範囲で動きましょう。', '균형을 잡고 편안한 범위에서 움직이세요.'],
    ['缓缓起身，双手收回', 'Slowly rise and bring both hands back in.', 'ゆっくり立ち上がり、両手を引き戻しましょう。', '천천히 일어나 두 손을 거두세요.'],
    ['向一侧转体探掌，再缓缓向下划弧', 'Turn to one side and reach with your palm, then trace a slow arc down.', '片側に体を向けて手のひらを伸ばし、ゆっくり弧を描いて下ろしましょう。', '몸을 한쪽으로 돌려 손바닥을 뻗은 다음 천천히 호를 그리며 내리세요.'],
    ['缓缓回正', 'Slowly return to face forward.', 'ゆっくり正面に戻りましょう。', '천천히 정면으로 돌아오세요.'],
    ['换侧转体探掌', 'Turn to the other side and reach with your palm.', '反対側に体を向け、手のひらを伸ばしましょう。', '반대쪽으로 몸을 돌려 손바닥을 뻗으세요.'],
    ['松肩回正', 'Relax your shoulders and return to face forward.', '肩の力を抜き、正面に戻りましょう。', '어깨 힘을 빼고 정면으로 돌아오세요.'],
    ['一脚前出，缓缓俯身向前下方伸手', 'Step forward, slowly lean and reach down in front of you.', '片足を前に出し、ゆっくり前傾して斜め下に手を伸ばしましょう。', '한 발을 앞으로 내디디고 천천히 몸을 숙여 앞쪽 아래로 손을 뻗으세요.'],
    ['换侧弓步，轻缓前伸', 'Switch your lunge and reach forward gently.', '反対側の弓歩に移り、前へゆっくり手を伸ばしましょう。', '반대쪽 발로 런지 자세를 바꾸고 앞으로 부드럽게 뻗으세요.'],
    ['双手轻放头后，准备前屈', 'Place both hands lightly behind your head and prepare to lean forward.', '両手を頭の後ろにそっと置き、前屈の準備をしましょう。', '두 손을 머리 뒤에 가볍게 놓고 몸을 숙일 준비를 하세요.'],
    ['上体缓慢前屈，双肘自然展开', 'Bend your upper body forward slowly and let your elbows open.', '上体をゆっくり前に倒し、両肘を自然に開きましょう。', '상체를 천천히 숙이고 양쪽 팔꿈치를 자연스럽게 벌리세요.'],
    ['停留在舒适位置，保持呼吸', 'Pause where you feel comfortable and keep breathing.', '楽な位置で止まり、呼吸を続けましょう。', '편안한 위치에서 잠시 멈추고 호흡을 이어 가세요.'],
    ['慢慢起身回正', 'Slowly rise and return to an upright position.', 'ゆっくり体を起こして正面に戻りましょう。', '천천히 몸을 일으켜 바른 자세로 돌아오세요.'],
    ['缓缓前俯，双手下垂，轻向一侧摆转', 'Lean forward slowly, let both arms hang and turn gently to one side.', 'ゆっくり前傾し、両手を下ろしたまま片側に軽く回りましょう。', '천천히 몸을 숙이고 두 손을 늘어뜨린 채 한쪽으로 가볍게 돌리세요.'],
    ['慢慢回正', 'Return to centre slowly.', 'ゆっくり正面に戻りましょう。', '천천히 정면으로 돌아오세요.'],
    ['缓缓前俯，轻向另一侧摆转', 'Lean forward slowly and turn gently to the other side.', 'ゆっくり前傾し、反対側へ軽く回りましょう。', '천천히 몸을 숙이고 반대쪽으로 가볍게 돌리세요.'],
    ['慢慢起身，准备收势', 'Slowly rise and get ready to finish.', 'ゆっくり体を起こし、最後の姿勢に備えましょう。', '천천히 몸을 일으켜 마무리할 준비를 하세요.'],
    ['坐稳，双脚平放地面', 'Sit steadily with both feet flat on the floor.', '安定して座り、両足を床につけましょう。', '안정적으로 앉아 두 발을 바닥에 붙이세요.'],
    ['合掌松肩，保持舒适', 'Bring your palms together and relax your shoulders.', '手のひらを合わせ、肩の力を抜きましょう。', '손바닥을 모으고 어깨 힘을 빼세요.'],
    ['放松肩膀，保持自然', 'Let your shoulders relax naturally.', '肩の力を抜き、自然な姿勢を保ちましょう。', '어깨 힘을 빼고 자연스러운 자세를 유지하세요.'],
    ['双手轻落，回到起始位置', 'Gently lower your hands to the starting position.', '両手をそっと下ろし、開始姿勢に戻りましょう。', '두 손을 가볍게 내려 시작 자세로 돌아오세요.'],
    ['左右舒展，保持舒适', 'Extend out to both sides as far as is comfortable.', '無理のない範囲で左右に伸ばしましょう。', '편안한 범위에서 양옆으로 뻗으세요.'],
    ['向上舒展，保持舒适', 'Reach upward as far as is comfortable.', '無理のない範囲で上に伸びましょう。', '편안한 범위에서 위로 뻗으세요.'],
    ['一手向上伸展，另一手放松', 'Reach one hand upward and relax the other.', '片手を上に伸ばし、もう片方の手は力を抜きましょう。', '한 손을 위로 뻗고 반대쪽 손의 힘을 빼세요.'],
    ['松肩，缓缓回正', 'Relax your shoulders and slowly return to centre.', '肩の力を抜いて、ゆっくり中央に戻りましょう。', '어깨 힘을 빼고 천천히 가운데로 돌아오세요.'],
    ['换另一侧伸展', 'Switch sides and stretch.', '反対側を伸ばしましょう。', '반대쪽을 뻗으세요.'],
    ['缓缓推收，保持舒适', 'Press forward and return slowly, within a comfortable range.', '無理のない範囲で、ゆっくり押し出して戻しましょう。', '편안한 범위에서 천천히 밀었다가 거두세요.'],
    ['放松回落，保持舒适', 'Relax and lower your hands to a comfortable position.', '力を抜いて、楽な位置に手を下ろしましょう。', '힘을 빼고 편안한 위치로 손을 내리세요.'],
    ['请进入镜头，让头部、双肩、双肘和双手清晰可见', 'Move into view so the camera can see your head, shoulders, elbows and hands.', '頭、肩、肘、手がはっきり映る位置に移動してください。', '머리와 양쪽 어깨, 팔꿈치, 손이 카메라에 보이도록 이동하세요.'],
    ['请调整镜头，让头部、双肘、双手完整入镜', 'Adjust the camera so your head, elbows and hands are all in view.', '頭、両肘、両手がすべて映るよう、カメラを調整してください。', '머리와 양쪽 팔꿈치, 손이 모두 보이도록 카메라를 조정하세요.'],
    ['请后退一些，让头部、双手和双脚完整入镜', 'Step back a little so your head, hands and feet are all in view.', '少し下がって、頭、両手、両足がすべて映るようにしてください。', '머리와 두 손, 두 발이 모두 보이도록 조금 뒤로 가세요.'],
    ['请正对镜头，让双肩清晰可见', 'Face the camera so both shoulders are clearly visible.', 'カメラに正面を向き、両肩がはっきり映るようにしてください。', '양쪽 어깨가 잘 보이도록 카메라를 정면으로 바라보세요.'],
    ['双肩有些倾斜，轻轻回到正中', 'Your shoulders are slightly tilted. Gently return to centre.', '両肩が少し傾いています。ゆっくり中央に戻しましょう。', '어깨가 조금 기울어져 있습니다. 부드럽게 가운데로 돌아오세요.'],
    ['双手慢慢放低，回到腹前或身体两侧', 'Slowly lower both hands to your sides or in front of your abdomen.', '両手をゆっくり下げ、お腹の前か体の横に戻しましょう。', '두 손을 천천히 내려 아랫배 앞이나 몸 옆에 두세요.'],
    ['两手轻轻向胸前靠拢', 'Bring your hands gently together in front of your chest.', '両手を胸の前でそっと近づけましょう。', '두 손을 가슴 앞에서 부드럽게 모으세요.'],
    ['双手抬到胸前', 'Lift both hands to chest height.', '両手を胸の高さまで上げましょう。', '두 손을 가슴 높이까지 들어 올리세요.'],
    ['双手稍微放低，轻合在胸前', 'Lower both hands slightly and bring your palms lightly together.', '両手を少し下げ、胸の前で手のひらを軽く合わせましょう。', '두 손을 조금 내려 가슴 앞에서 손바닥을 가볍게 맞대세요.'],
    ['左手再向上抬一点，到头顶上方', 'Raise your left hand a little higher, above your head.', '左手をもう少し上げて、頭の上まで持ち上げましょう。', '왼손을 머리 위까지 조금 더 올리세요.'],
    ['左臂再抬高一点，与肩同高', 'Raise your left arm a little higher, to shoulder height.', '左腕をもう少し上げて、肩の高さにしましょう。', '왼팔을 어깨 높이까지 조금 더 올리세요.'],
    ['左臂稍微放低一点', 'Lower your left arm slightly.', '左腕を少し下ろしましょう。', '왼팔을 조금 내리세요.'],
    ['左臂向身体外侧展开', 'Extend your left arm to the side.', '左腕を体の外側へ伸ばしましょう。', '왼팔을 몸 바깥쪽으로 펼치세요.'],
    ['左侧手肘再伸展一点，保持舒适', 'Straighten your left elbow a little more, as far as feels comfortable.', '無理のない範囲で左肘をもう少し伸ばしましょう。', '편안한 범위에서 왼쪽 팔꿈치를 조금 더 펴세요.'],
    ['右手再向上抬一点，到头顶上方', 'Raise your right hand a little higher, above your head.', '右手をもう少し上げて、頭の上まで持ち上げましょう。', '오른손을 머리 위까지 조금 더 올리세요.'],
    ['右臂再抬高一点，与肩同高', 'Raise your right arm a little higher, to shoulder height.', '右腕をもう少し上げて、肩の高さにしましょう。', '오른팔을 어깨 높이까지 조금 더 올리세요.'],
    ['右臂稍微放低一点', 'Lower your right arm slightly.', '右腕を少し下ろしましょう。', '오른팔을 조금 내리세요.'],
    ['右臂向身体外侧展开', 'Extend your right arm to the side.', '右腕を体の外側へ伸ばしましょう。', '오른팔을 몸 바깥쪽으로 펼치세요.'],
    ['右侧手肘再伸展一点，保持舒适', 'Straighten your right elbow a little more, as far as feels comfortable.', '無理のない範囲で右肘をもう少し伸ばしましょう。', '편안한 범위에서 오른쪽 팔꿈치를 조금 더 펴세요.'],
    ['上体缓缓前屈，双手保持轻贴', 'Slowly lean your upper body forward, keeping your hands in light contact.', '両手を軽く添えたまま、上体をゆっくり前に倒しましょう。', '두 손을 가볍게 댄 채 상체를 천천히 앞으로 숙이세요.'],
    ['两手握拳，双臂缓缓下落', 'Make fists and slowly lower both arms.', '両手を握り、両腕をゆっくり下ろしましょう。', '두 손을 주먹 쥐고 양팔을 천천히 내리세요.'],
    ['两肘缓缓合拢，上体随之轻缓前俯', 'Bring your elbows slowly together and lean your upper body gently forward.', '両肘をゆっくり閉じ、それに合わせて上体を軽く前に倒しましょう。', '양쪽 팔꿈치를 천천히 모으면서 상체를 가볍게 앞으로 숙이세요.'],
    ['两臂从前方抬起，在胸前轻轻合掌', 'Lift both arms in front of you and bring your palms lightly together at your chest.', '両腕を前から上げ、胸の前で手のひらを軽く合わせましょう。', '양팔을 앞쪽으로 들어 가슴 앞에서 손바닥을 가볍게 맞대세요.'],
    ['保持前俯，轻轻向左摆尾，再回中间', 'Stay leaning forward, sway gently to the left and return to centre.', '前傾したまま左に軽く揺れ、中央に戻りましょう。', '몸을 숙인 채 왼쪽으로 가볍게 흔들었다가 가운데로 돌아오세요.'],
    ['保持松肩合掌，准备下一势', 'Keep your shoulders relaxed and palms together. Prepare for the next movement.', '肩の力を抜いて合掌を保ち、次の動きに備えましょう。', '어깨 힘을 빼고 손바닥을 모은 채 다음 동작을 준비하세요.'],
    ['保持胸前合掌，目光看向前下方', 'Keep your palms together at your chest and look ahead and slightly down.', '胸の前で合掌したまま、視線を斜め前下方に向けましょう。', '가슴 앞에서 손바닥을 모은 채 시선을 앞쪽 아래로 두세요.'],
    ['再次缓慢前屈，停在舒适的位置', 'Bend forward slowly again and stop where it feels comfortable.', 'もう一度ゆっくり前屈し、無理のない位置で止まりましょう。', '다시 천천히 앞으로 숙여 편안한 위치에서 멈추세요.'],
    ['前后双臂缓缓展开，再舒展一次', 'Slowly open your arms forward and back, then stretch once more.', '両腕をゆっくり前後に開き、もう一度伸びましょう。', '양팔을 천천히 앞뒤로 펼치고 한 번 더 뻗으세요.'],
    ['前后开步，双手握拳，前手缓缓回拽', 'Set one foot in front, make fists and slowly pull the front hand back.', '足を前後に開き、両手を握って、前の手をゆっくり引きましょう。', '두 발을 앞뒤로 벌리고 주먹을 쥔 뒤 앞쪽 손을 천천히 당기세요.'],
    ['前迈成弓步，双手前扑，俯身下按', 'Step into a lunge, reach both hands forward, then lean and press down.', '一歩前に踏み出し、両手を前へ伸ばして、前傾しながら下に押しましょう。', '한 발을 앞으로 내디뎌 런지 자세를 취하고 두 손을 앞으로 뻗은 뒤 몸을 숙여 아래로 누르세요.'],
    ['十指交叉翻掌外撑，再内收下按、缓缓前俯', 'Interlace your fingers, turn your palms outward and press. Draw them back in, press down and slowly lean forward.', '指を組み、手のひらを外へ返して押し出しましょう。手を戻して下に押し、ゆっくり前傾します。', '손가락을 깍지 끼고 손바닥을 바깥으로 돌려 밀어 주세요. 다시 거두어 아래로 누르며 천천히 숙이세요.'],
    ['双手握固收腰，右手松开，向左探掌', 'Bring both fists to your waist, then open the right hand and reach to the left.', '両手を握って腰に引き、右手を開いて左へ伸ばしましょう。', '두 주먹을 허리로 가져온 뒤 오른손을 펴 왼쪽으로 뻗으세요.'],
    ['双掌向上托举，指尖相对', 'Lift both palms up, with your fingertips facing each other.', '指先を向かい合わせ、両手のひらを上に持ち上げましょう。', '손끝이 서로 마주 보도록 두 손바닥을 위로 들어 올리세요.'],
    ['双掌缓缓向前推出', 'Slowly press both palms forward.', '両手のひらをゆっくり前へ押し出しましょう。', '두 손바닥을 천천히 앞으로 미세요.'],
    ['双臂从两侧抬起，两掌轻掩耳侧', 'Lift both arms from the sides and lightly cup your hands near your ears.', '両腕を横から上げ、両手を耳元にそっと添えましょう。', '양팔을 옆에서 들어 올리고 두 손을 귀 옆에 가볍게 대세요.'],
    ['双臂侧平举，掌心向下，开步站稳', 'Raise both arms sideways with palms down, and stand steadily with your feet apart.', '手のひらを下に向けて両腕を真横に上げ、足を開いて安定して立ちましょう。', '손바닥이 아래를 향하도록 양팔을 옆으로 들고 두 발을 벌려 안정적으로 서세요.'],
    ['双臂前后展开，完成这一侧', 'Open your arms forward and back to finish this side.', '両腕を前後に開き、この側の動きを終えましょう。', '양팔을 앞뒤로 펼쳐 이쪽 동작을 마치세요.'],
    ['双臂沿水平方向向两侧展开', 'Open both arms sideways at shoulder height.', '両腕を肩の高さで左右に開きましょう。', '양팔을 어깨 높이에서 양옆으로 펴세요.'],
    ['坐腕立掌，双臂保持平展', 'Lift your palms upright at the wrists while keeping your arms level.', '両腕を水平に保ち、手首を曲げて手のひらを立てましょう。', '양팔을 수평으로 유지하며 손목을 굽혀 손바닥을 세우세요.'],
    ['屈肘收回，在胸前重新立掌', 'Bend your elbows and bring your upright palms back in front of your chest.', '肘を曲げて引き戻し、胸の前で手のひらを立て直しましょう。', '팔꿈치를 굽혀 두 손을 거두고 가슴 앞에서 손바닥을 다시 세우세요.'],
    ['展肩扩胸，两手收至胸前立掌', 'Open your shoulders and chest gently, then bring your palms upright in front of your chest.', '肩と胸を軽く開き、両手を胸の前に戻して手のひらを立てましょう。', '어깨와 가슴을 가볍게 열고 두 손을 가슴 앞으로 가져와 손바닥을 세우세요.'],
    ['左脚侧开半步，两脚平行站稳', 'Step your left foot half a step to the side and stand steadily with your feet parallel.', '左足を横へ半歩開き、両足を平行にして立ちましょう。', '왼발을 옆으로 반걸음 옮겨 두 발을 나란히 두고 안정적으로 서세요.'],
    ['扣脚转身，收成丁步，双手握固', 'Turn your foot inward and turn your body. Bring your feet into a T-stance and close both fists.', 'つま先を内に向けて体を回し、足を丁字に寄せて両手を握りましょう。', '발끝을 안으로 돌리며 몸을 돌린 뒤 두 발을 T자 모양으로 모으고 주먹을 쥐세요.'],
    ['抬肘，两臂向前平伸', 'Lift your elbows and extend both arms level in front of you.', '肘を上げ、両腕を前へ水平に伸ばしましょう。', '팔꿈치를 들어 양팔을 앞으로 수평하게 뻗으세요.'],
    ['换侧下按划弧，起身收拳于腰间', 'Switch sides, press down in an arc, then rise and bring your fists to your waist.', '反対側で弧を描きながら下に押し、起き上がって拳を腰に戻しましょう。', '반대쪽에서 호를 그리며 아래로 누른 뒤 몸을 일으켜 주먹을 허리로 가져오세요.'],
    ['换侧做肘部开合，随动作轻缓俯身', 'Switch sides, open and close your elbows, and gently lean forward with the movement.', '反対側で肘を開閉し、その動きに合わせて軽く前傾しましょう。', '반대쪽에서 팔꿈치를 벌렸다 모으며 몸을 가볍게 숙이세요.'],
    ['换侧前扑俯身，两掌缓缓下按', 'Switch sides, reach and lean forward, then slowly press both palms down.', '反対側で手を伸ばして前傾し、両手のひらをゆっくり下に押しましょう。', '반대쪽에서 앞으로 뻗으며 상체를 숙이고 두 손바닥을 천천히 아래로 누르세요.'],
    ['换向转身，交换上托与贴背的手', 'Turn the other way and switch which hand lifts and which rests on your back.', '反対を向き、上げる手と背中に添える手を入れ替えましょう。', '반대쪽으로 몸을 돌려 위로 드는 손과 등에 대는 손을 바꾸세요.'],
    ['换左手松开，向右侧探掌', 'Open your left hand and reach to the right.', '今度は左手を開き、右側へ伸ばしましょう。', '이번에는 왼손을 펴 오른쪽으로 뻗으세요.'],
    ['换脚转身，换侧握拳牵引', 'Switch feet as you turn and pull with the opposite fist.', '足を入れ替えて体を回し、反対側の拳を引きましょう。', '발을 바꾸며 몸을 돌리고 반대쪽 주먹을 당기세요.'],
    ['掌向下按，前俯划弧，再握固收腰', 'Press your palm down, lean forward and trace an arc, then close your fist and bring it to your waist.', '手のひらを下に押し、前傾して弧を描いてから、拳を握って腰に戻しましょう。', '손바닥을 아래로 누르고 몸을 숙여 호를 그린 뒤 주먹을 쥐어 허리로 가져오세요.'],
    ['放下双臂，准备前后开步', 'Lower both arms and get ready to step one foot forward.', '両腕を下ろし、足を前後に開く準備をしましょう。', '양팔을 내리고 두 발을 앞뒤로 벌릴 준비를 하세요.'],
    ['放松回正，两臂自然平展', 'Relax and face forward, letting both arms extend level to the sides.', '力を抜いて正面に戻り、両腕を自然に横へ伸ばしましょう。', '힘을 빼고 정면으로 돌아와 양팔을 자연스럽게 수평으로 펼치세요.'],
    ['松腕放松，双掌保持前伸', 'Relax your wrists and keep both palms extended forward.', '手首の力を抜き、両手のひらを前に伸ばしたまま保ちましょう。', '손목 힘을 빼고 두 손바닥을 앞으로 뻗은 상태를 유지하세요.'],
    ['松腕松肘，双臂水平收向前方', 'Relax your wrists and elbows and bring both arms level in front of you.', '手首と肘の力を抜き、両腕を水平に保ちながら前に戻しましょう。', '손목과 팔꿈치 힘을 빼고 양팔을 수평으로 앞쪽에 모으세요.'],
    ['站稳后轻提脚跟，继续向上托掌', 'Once steady, lift your heels gently and continue pressing your palms up.', '安定して立てたら、かかとを軽く上げ、手のひらをさらに上へ伸ばしましょう。', '안정적으로 선 뒤 뒤꿈치를 살짝 들어 손바닥을 계속 위로 받쳐 올리세요.'],
    ['缓缓伸展起身，保持肩颈放松', 'Slowly stretch and rise, keeping your shoulders and neck relaxed.', '肩と首の力を抜いたまま、ゆっくり伸びて起き上がりましょう。', '어깨와 목의 힘을 빼고 천천히 몸을 펴 일어나세요.'],
    ['缓缓屈膝下落，两掌向下按', 'Slowly bend your knees and lower, pressing both palms down.', '膝をゆっくり曲げて腰を落とし、両手のひらを下に押しましょう。', '무릎을 천천히 굽혀 몸을 낮추며 두 손바닥을 아래로 누르세요.'],
    ['缓缓起身握固，转身换侧成丁步', 'Rise slowly and close your fists, then turn into a T-stance on the other side.', 'ゆっくり起きて拳を握り、体を回して反対側で足を丁字にしましょう。', '천천히 일어나 주먹을 쥐고 몸을 돌려 반대쪽에서 두 발을 T자 모양으로 두세요.'],
    ['翻掌向上，像捧起物品一样缓缓起身', 'Turn your palms up and rise slowly as if lifting an object.', '手のひらを上に返し、物をすくい上げるようにゆっくり起きましょう。', '손바닥을 위로 돌리고 물건을 받쳐 올리듯 천천히 일어나세요.'],
    ['翻掌，屈肘收至耳侧附近', 'Turn your palms, bend your elbows and bring your hands near your ears.', '手のひらを返し、肘を曲げて両手を耳元まで戻しましょう。', '손바닥을 돌리고 팔꿈치를 굽혀 두 손을 귀 가까이 가져오세요.'],
    ['起身后翻掌向下，两臂回到侧平举', 'Rise, turn your palms down and bring your arms back to shoulder height at your sides.', '起き上がって手のひらを下に返し、両腕を横の肩の高さに戻しましょう。', '몸을 일으킨 뒤 손바닥을 아래로 돌리고 양팔을 옆으로 어깨 높이까지 올리세요.'],
    ['身体仍保持前俯，换向右侧轻缓摆尾', 'Stay leaning forward and gently sway to the right.', '前傾したまま、今度は右へゆっくり揺れましょう。', '몸을 숙인 채 이번에는 오른쪽으로 부드럽게 흔드세요.'],
    ['转正展开双臂，换侧绕头贴背', 'Face forward and open both arms. Switch the hand behind your head and the hand on your back.', '正面に戻って両腕を開き、頭の後ろに回す手と背中に添える手を入れ替えましょう。', '정면으로 돌아와 양팔을 펼친 뒤 머리 뒤로 돌리는 손과 등에 대는 손을 바꾸세요.'],
    ['转正慢慢起身，两臂上抱，再缓缓下引', 'Face forward and rise slowly. Lift both arms in a rounded shape and lower them gently.', '正面に戻ってゆっくり起き、両腕を丸く上げてからゆっくり下ろしましょう。', '정면으로 돌아와 천천히 일어나 양팔을 둥글게 들어 올렸다가 부드럽게 내리세요.'],
    ['转身抡臂，一手绕头拨耳，另一手贴背', 'Turn and circle your arms, bringing one hand around your head near your ear and the other to your back.', '体を回しながら腕を回し、片手を頭の周りから耳元へ、もう片方を背中に添えましょう。', '몸을 돌리며 팔을 돌려 한 손은 머리 주위를 거쳐 귀 옆에, 다른 손은 등에 대세요.'],
    ['转身，一手向上托掌，另一手贴背', 'Turn your body, lift one palm upward and rest the other hand against your back.', '体を回し、片手のひらを上へ、もう片方の手を背中に添えましょう。', '몸을 돌려 한 손바닥을 위로 들어 올리고 다른 손은 등에 대세요.'],
    // Daily movement prompts and camera guidance.
    ['左右交替上托，每次回到身侧。左右各两次，共四次', 'Alternate lifting each palm up, returning to your side each time. Do two lifts on each side.', '片手ずつ交互に上へ伸ばし、毎回体の横に戻しましょう。左右それぞれ二回です。', '양손을 번갈아 위로 들고 매번 몸 옆으로 돌려놓으세요. 좌우 두 번씩 하세요.'],
    ['一手向同侧伸出，收回，再换另一边', 'Reach one hand out to its side and bring it back. Then switch sides.', '片手を同じ側へ伸ばして戻し、反対側も行いましょう。', '한 손을 같은 쪽으로 뻗었다가 거두고 반대쪽도 하세요.'],
    ['从胸前展开双臂，再合回，慢慢做两次', 'Open both arms from your chest and bring them back together. Repeat slowly twice.', '胸の前から両腕を開き、また閉じましょう。ゆっくり二回行います。', '가슴 앞에서 양팔을 펼쳤다가 다시 모으세요. 천천히 두 번 하세요.'],
    ['轻搓双掌，贴在腰侧上下轻摩两个来回，再收回', 'Gently rub your palms together. Place them at your waist and make two small up-and-down strokes, then return.', '手のひらを軽くこすり合わせ、腰の左右に当てて小さく上下に二往復してから戻しましょう。', '손바닥을 가볍게 비빈 뒤 허리 양옆에 대고 위아래로 두 번 문지른 다음 거두세요.'],
    ['放下双手，肩膀缓缓提起、向后、落下，做两圈', 'Lower your hands and slowly roll your shoulders up, back and down. Make two circles.', '両手を下ろし、肩をゆっくり上げて後ろに回し、下ろしましょう。二回行います。', '두 손을 내리고 어깨를 천천히 위로, 뒤로, 아래로 돌리세요. 두 번 하세요.'],
    ['双手从胸前缓缓落下，放松停稳', 'Slowly lower both hands from your chest, relax and pause.', '両手を胸の前からゆっくり下ろし、力を抜いて止まりましょう。', '두 손을 가슴 앞에서 천천히 내리고 힘을 빼고 잠시 멈추세요.'],
    ['双肘靠近身体，双腕慢慢画小圈，顺逆各两圈', 'Keep both elbows close to your body and trace small circles with your wrists, two in each direction.', '両肘を体に寄せ、手首で小さな円をゆっくり描きましょう。両方向に二回ずつです。', '양쪽 팔꿈치를 몸 가까이 두고 두 손목으로 작은 원을 천천히 그리세요. 방향마다 두 번씩 하세요.'],
    ['请正对镜头，让头、双肩、双肘和双手完整入镜', 'Face the camera with your head, shoulders, elbows and hands in view.', 'カメラに正面を向き、頭、肩、肘、手がすべて映るようにしてください。', '카메라를 정면으로 바라보고 머리와 어깨, 팔꿈치, 손이 모두 보이게 하세요.'],
    ['双手的位置暂时看不清。请让两只手腕都露出来，必要时稍微后退', 'Bring both wrists into view. Move back a little if needed.', '両手首が映るようにしてください。必要であれば、少し後ろに下がってください。', '양쪽 손목이 보이게 하세요. 필요하면 조금 뒤로 가세요.'],
    ['请让两只手的食指侧朝向镜头，露出指尖和手腕', 'Let the camera see both wrists and the index-finger side of each hand.', '両手の人差し指側をカメラに向け、指先と手首が映るようにしてください。', '양손의 검지 쪽을 카메라로 향해 손끝과 손목이 보이게 하세요.'],
    ['身体有些侧倾。请先回到正中，让双肩大致齐平', 'Return to centre with both shoulders roughly level.', 'まず中央に戻り、両肩をほぼ同じ高さにしましょう。', '가운데로 돌아와 양쪽 어깨의 높이를 비슷하게 맞추세요.'],
    ['两臂自然放低，双肩松下来，稍停一下', 'Rest both arms low, relax your shoulders and pause briefly.', '両腕を自然に下ろし、肩の力を抜いて少し止まりましょう。', '양팔을 자연스럽게 내리고 어깨 힘을 뺀 채 잠시 멈추세요.'],
    ['双臂保持放低，缓缓把两肩一起提起一点', 'Keep your arms low and gently lift both shoulders together.', '両腕を下げたまま、両肩をそろえてゆっくり少し上げましょう。', '양팔을 내린 채 양쪽 어깨를 함께 천천히 조금 들어 올리세요.'],
    ['下巴保持平稳，让双肩向后、向下回到放松的位置', 'Keep your chin steady and roll both shoulders back and down to their starting height.', 'あごを動かさず、両肩を後ろから下に回して楽な位置に戻しましょう。', '턱을 움직이지 말고 양쪽 어깨를 뒤로, 아래로 돌려 편안한 위치로 돌아오세요.'],
    ['下巴保持平稳，让肩膀带动回环', 'Keep your chin steady and let your shoulders lead the roll.', 'あごを安定させ、肩から回しましょう。', '턱을 고정하고 어깨부터 돌리세요.'],
    ['双手回到胸前靠拢，双肘自然弯曲', 'Bring both hands close in front of your chest, with soft elbows.', '両手を胸の前に戻して近づけ、肘は自然に曲げましょう。', '양손을 가슴 앞으로 가져와 가까이 두고 팔꿈치를 자연스럽게 굽히세요.'],
    ['双手从胸前向各自一侧分开，左右手一起展开', 'Open both hands from your chest, each towards its own side.', '胸の前から両手を左右それぞれの側へ同時に開きましょう。', '가슴 앞에서 양손을 각자의 방향으로 동시에 펼치세요.'],
    ['先把两只手放在身前、胸口附近，稍停一下', 'Start with both hands in front of your chest and pause briefly.', 'まず両手を胸の前に置いて、少し止まりましょう。', '먼저 양손을 가슴 앞에 두고 잠시 멈추세요.'],
    ['让两只手从胸前慢慢落到大腿上', 'Slowly lower both hands from your chest to your thighs.', '胸の前から両手を太ももの上へゆっくり下ろしましょう。', '양손을 가슴 앞에서 허벅지 위로 천천히 내리세요.'],
    ['让两只手从胸前慢慢落到身体两侧', 'Slowly lower both hands from your chest to your sides.', '胸の前から両手を体の横へゆっくり下ろしましょう。', '양손을 가슴 앞에서 몸 양옆으로 천천히 내리세요.'],
    ['双手已落下。在这里停稳，保持自然呼吸', 'Your hands are down. Let them rest here and breathe naturally.', '両手を下ろした位置で止まり、自然に呼吸しましょう。', '양손을 내린 자세를 유지하고 자연스럽게 호흡하세요.'],
    ['双手先收回身前或放低，肩膀保持平稳', 'Bring your hands in front of you or lower them. Keep your shoulders level.', '両手を前に戻すか下げ、肩を安定させましょう。', '먼저 양손을 몸 앞으로 가져오거나 내리고 어깨를 안정적으로 유지하세요.'],
    ['一手向上托到额头附近，另一只手向下舒展', 'Lift one hand towards forehead height while extending the other down.', '片手を額の高さまで上げ、反対の手を下へ伸ばしましょう。', '한 손을 이마 높이까지 들어 올리고 다른 손은 아래로 뻗으세요.'],
    ['换另一只手上托，刚才举起的手向下放松', 'Lift the other hand now, letting the first one reach down.', '反対の手を上げ、先ほど上げた手は力を抜いて下ろしましょう。', '이번에는 반대 손을 위로 들고 먼저 들었던 손은 힘을 빼고 내리세요.'],
    ['一手伸向同侧，另一只手留在身前或身侧', 'Reach one hand out to its own side and keep the other close to you.', '片手を同じ側へ伸ばし、反対の手は体の前か横に置きましょう。', '한 손을 같은 쪽으로 뻗고 다른 손은 몸 앞이나 옆에 두세요.'],
    ['换另一只手向同侧舒展，身体保持平稳', 'Reach out to the other side now, keeping your body steady.', '体を安定させたまま、反対の手を同じ側へ伸ばしましょう。', '몸을 안정적으로 유지하며 반대 손을 같은 쪽으로 뻗으세요.'],
    ['双肘靠近身体，让两只手在镜头前慢慢画小圈', 'Keep both elbows close and trace small circles with both hands facing the camera.', '両肘を体に寄せ、カメラの前で両手をゆっくり小さく回しましょう。', '양쪽 팔꿈치를 몸 가까이 두고 카메라 앞에서 양손으로 작은 원을 천천히 그리세요.'],
    ['换个方向，两只手都慢慢画小圈', 'Reverse direction and draw small circles with both hands.', '反対方向に、両手でゆっくり小さな円を描きましょう。', '방향을 바꾸어 양손으로 작은 원을 천천히 그리세요.'],
    ['两手靠在一起，在胸腹前轻轻来回搓动几下', 'Hold your palms close in front of you and gently rub them back and forth.', '両手を胸とお腹の前で合わせ、軽く何度かこすり合わせましょう。', '양손을 가슴과 배 앞에서 모아 가볍게 몇 번 문지르세요.'],
    ['把双手放在腰部两侧，小幅上下轻摩两个来回', 'Rest your palms at the sides of your waist and make two small up-and-down strokes.', '両手を腰の左右に当て、上下に小さく二往復しましょう。', '양손을 허리 양옆에 대고 위아래로 가볍게 두 번 문지르세요.'],
    ['把两只手从腰侧收回身前靠拢', 'Bring both hands together again in front of your body.', '腰の横から両手を体の前に戻して近づけましょう。', '양손을 허리 옆에서 몸 앞으로 가져와 모으세요.'],
    ['已识别本式动作', 'Movement recognised.', '動作を確認しました。', '동작을 확인했습니다.']
  ];

  const languages = {en: 0, ja: 1, ko: 2};
  const messages = {
    preview: ['First, watch the demonstration.', 'まずお手本を見ましょう。', '먼저 시범을 보세요.'],
    breathe: ['Breathe naturally.', '自然に呼吸しましょう。', '자연스럽게 호흡하세요.'],
    inhale: ['Breathe in gently.', '自然に息を吸いましょう。', '자연스럽게 숨을 들이쉬세요.'],
    exhale: ['Breathe out gently.', '自然に息を吐きましょう。', '자연스럽게 숨을 내쉬세요.'],
    fallback: ['Check the on-screen guidance and move at a comfortable pace.', '画面の案内を確認し、無理のないペースで動きましょう。', '화면 안내를 확인하고 편안한 속도로 움직이세요.'],
    playing: ['Playing with your device’s voice.', '端末の音声で再生しています。', '기기의 음성으로 재생 중입니다.'],
    unavailable: ['This device could not play the selected voice. Follow the on-screen guidance, or choose another voice language.', '選択した言語の音声を再生できません。画面の案内を確認するか、別の音声言語を選んでください。', '선택한 언어의 음성을 재생할 수 없습니다. 화면의 안내를 따르거나 다른 음성 언어를 선택하세요.']
  };

  cues.push(
    ['坐稳就好，双脚踩实','Settle in, with both feet on the floor.','楽に座り、両足を床につけましょう。','편하게 앉아 두 발을 바닥에 붙이세요.'],
    ['慢慢回正','Slowly come back to centre.','ゆっくり正面に戻りましょう。','천천히 정면으로 돌아오세요.'],
    ['换左边，轻轻转','Gently turn to the left.','左へやさしくひねりましょう。','왼쪽으로 가볍게 돌려 보세요.'],
    ['向右，转一点就好','A small turn to the right.','右へ少しだけひねりましょう。','오른쪽으로 살짝만 돌아보세요.'],
    ['再向左，慢慢来','Back to the left, nice and slow.','もう一度、ゆっくり左へ。','다시 왼쪽으로 천천히 돌아보세요.'],
    ['一手扶稳，另一手轻轻抬起','Steady one hand. Gently raise the other.','片手で支え、もう片方の手をそっと上げましょう。','한 손으로 몸을 지탱하고 다른 손을 천천히 드세요.'],
    ['换左边，侧腰轻轻伸展','Switch left and gently stretch your side.','左側に移り、わき腹をやさしく伸ばしましょう。','왼쪽으로 바꿔 옆구리를 가볍게 늘려 보세요.'],
    ['这次往右，轻轻伸','Gently stretch to the right.','今度は右へ、やさしく伸ばします。','이번엔 오른쪽으로 가볍게 늘려 보세요.'],
    ['最后向左，伸到舒服就好','One last stretch to the left. Stay comfortable.','最後は左へ、心地よいところまで。','마지막으로 왼쪽으로 편안한 만큼만 늘려 보세요.'],
    ['轻轻吸气','Breathe in gently.','やさしく息を吸います。','가볍게 숨을 들이마시세요.'],
    ['慢慢呼气，让背拱起来','Breathe out slowly and round your back.','ゆっくり息を吐いて背中を丸めます。','천천히 숨을 내쉬며 등을 둥글게 만드세요.'],
    ['吸气，胸口轻轻打开','Breathe in and gently open your chest.','息を吸い、胸をやさしく開きます。','숨을 들이마시며 가슴을 가볍게 펴세요.'],
    ['呼气，背再轻轻拱起','Breathe out and gently round your back again.','息を吐き、もう一度やさしく背中を丸めます。','숨을 내쉬며 다시 등을 가볍게 둥글게 만드세요.'],
    ['再轻轻吸气','Gently breathe in again.','もう一度、やさしく息を吸います。','다시 가볍게 숨을 들이마시세요.'],
    ['慢慢坐稳，歇一下','Sit back gently and take a moment.','ゆっくり座り直して、ひと休み。','천천히 편하게 앉아 잠시 쉬세요.']
  );

  const bySource = new Map(cues.map(([source, ...translations]) => [source, translations]));
  const breathMessages = {'保持自然呼吸': 'breathe', '自然呼吸': 'breathe', '自然吸气': 'inhale', '自然呼气': 'exhale'};
  const message = (key, language) => messages[key]?.[languages[language]];

  function translate(text, language) {
    const index = languages[language];
    let source = text.trim().replace(/[。！？]+$/, '');
    let prefix = '';
    let breath = '';
    if (/^(先看[^。]+。|跟随示范，)/.test(source)) {
      prefix = message('preview', language);
      source = source.replace(/^(先看[^。]+。|跟随示范，)/, '');
    }
    if (!bySource.has(source)) {
      const match = source.match(/(?:。|\s+)(保持自然呼吸|自然呼吸|自然吸气|自然呼气)$/);
      if (match) {
        breath = message(breathMessages[match[1]], language);
        source = source.slice(0, -match[0].length).trim().replace(/[。！？]+$/, '');
      }
    }
    const cue = bySource.get(source)?.[index] || message(breathMessages[source], language) || message('fallback', language);
    return [prefix, cue, breath].filter(Boolean).join(language === 'ja' ? '' : ' ');
  }

  window.QimaiVoiceLocales = { translate, message };
})();
