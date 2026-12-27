-- ============================================================================
-- LOVE IN HEART — Seed Data (Catalog items, Questions, Mini Games)
-- Note: No fake users or couples are seeded.
-- ============================================================================

INSERT INTO public.pet_items (name, category, price, hunger_boost, happiness_boost, energy_boost, cleanliness_boost, health_boost, min_level, icon_key)
VALUES
  ('Bánh dâu tây', 'food', 15, 25, 10, 5, 0, 0, 1, 'cake'),
  ('Sữa ấm mật ong', 'food', 20, 20, 15, 15, 0, 5, 1, 'milk'),
  ('Cơm hộp tình yêu', 'food', 35, 45, 20, 10, 0, 5, 2, 'utensils'),
  ('Bóng len pastel', 'toy', 25, 0, 30, -10, -5, 0, 1, 'sparkles'),
  ('Xà phòng hoa hồng', 'toy', 20, 0, 10, 0, 40, 5, 1, 'droplets'),
  ('Vitamin trái tim', 'medicine', 30, 0, 5, 10, 0, 35, 1, 'heart-pulse'),
  ('Nơ cổ lụa hồng', 'accessory', 60, 0, 15, 0, 0, 0, 2, 'ribbon'),
  ('Vương miện nhỏ', 'accessory', 120, 0, 25, 0, 0, 0, 4, 'crown'),
  ('Đèn ngủ đám mây', 'decor', 90, 0, 10, 15, 0, 0, 2, 'cloud')
ON CONFLICT DO NOTHING;

INSERT INTO public.questions (category, prompt, is_daily)
VALUES
  ('getting_to_know', 'Khoảnh khắc nào khiến bạn nhận ra mình thích người ấy?', true),
  ('memories', 'Buổi hẹn hò nào của hai đứa mà bạn nhớ nhất cho đến hôm nay?', true),
  ('love', 'Điều nhỏ bé nào người ấy làm mỗi ngày khiến bạn thấy được yêu thương nhất?', true),
  ('future', 'Một nơi trên thế giới mà bạn nhất định muốn cùng người ấy đặt chân tới?', true),
  ('hobbies', 'Nếu cuối tuần cả hai có 24 giờ không điện thoại, bạn muốn chúng ta làm gì?', false),
  ('fun', 'Thói quen đáng yêu hoặc hơi ngố nào của người ấy khiến bạn hay bật cười?', false),
  ('deep', 'Khi bạn căng thẳng hoặc buồn nhất, bạn mong người ấy ở bên theo cách nào?', true),
  ('challenge', 'Thử thách hôm nay: Gửi cho người ấy một bức ảnh bầu trời hoặc góc làm việc kèm 1 lời nhắn ngọt ngào!', true)
ON CONFLICT DO NOTHING;

INSERT INTO public.games (slug, title, description, game_type, config)
VALUES
  (
    'guess-preference',
    'Đoán sở thích người yêu',
    'Trả lời nhanh sở thích của đối phương và xem hai bạn hiểu nhau đến đâu.',
    'guess_preference',
    '{"rounds": ["Món ăn yêu thích khi trời mưa?", "Màu sắc yêu thích nhất?", "Thích đi biển hay đi núi hơn?", "Thức uống quen thuộc mỗi sáng?"]}'::jsonb
  ),
  (
    'who-knows-better',
    'Ai hiểu đối phương hơn?',
    'Cả hai cùng chọn câu trả lời bí mật và so sánh độ ăn ý theo thời gian thực.',
    'who_knows_better',
    '{"rounds": ["Ai là người ngủ nướng nhiều hơn?", "Ai hay ghen đáng yêu hơn?", "Ai thường là người làm hòa trước?", "Ai nhớ ngày kỷ niệm kỹ hơn?"]}'::jsonb
  ),
  (
    'love-quiz',
    'Quiz tình yêu',
    'Bộ câu hỏi trắc nghiệm vui về thói quen, kỷ niệm và ngôn ngữ tình yêu.',
    'love_quiz',
    '{"rounds": ["Ngôn ngữ tình yêu chính của bạn là gì?", "Kỷ niệm đáng nhớ nhất tháng qua?", "Điều bạn trân trọng nhất ở đối phương?"]}'::jsonb
  ),
  (
    'truth-or-dare',
    'Truth or Dare',
    'Thật lòng hay Thử thách dành riêng cho các cặp đôi.',
    'truth_or_dare',
    '{"truths": ["Ấn tượng đầu tiên của bạn về mình là gì?", "Điều bạn từng ngại nói với mình?"], "dares": ["Gửi 1 tin nhắn thoại nói thương bạn 5 giây", "Chụp selfie gửi ngay vào chat"]}'::jsonb
  ),
  (
    'spin-wheel',
    'Vòng quay ngẫu nhiên',
    'Quay để chọn hoạt động hẹn hò hoặc phần thưởng ngọt ngào hôm nay.',
    'spin_wheel',
    '{"slices": ["Nấu ăn cùng nhau", "Ôm nhau 30 giây", "Xem phim lãng mạn", "Đi dạo uống trà sữa", "Massage vai cho nhau", "Viết 1 dòng nhật ký"]}'::jsonb
  ),
  (
    'couple-bingo',
    'Bingo cặp đôi',
    'Đánh dấu những điều dễ thương hai bạn đã cùng nhau thực hiện.',
    'couple_bingo',
    '{"cells": ["Nắm tay đi dạo", "Chụp ảnh photobooth", "Nấu bữa tối", "Xem hoàng hôn", "Mặc đồ đôi", "Tặng quà bất ngờ", "Nghe chung 1 bài hát", "Đi du lịch xa", "Kỷ niệm 100 ngày"]}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;
