# Черта — обновление интерфейса

- Нижняя панель навигации: Главная, Отслеживание, Цели, Настройки.
- Создание привычки вынесено в отдельную раскрывающуюся панель на главном экране.
- Привычки отображаются стопкой карточек; свайп влево/вправо или стрелки переключают верхнюю карточку. Карточки не удаляются и не теряются при перелистывании.
- Цели создаются в отдельной форме на вкладке «Цели» и ведутся в списке активных целей.
- Цель поддерживает этапы и необязательный дедлайн. Процент и полоса прогресса показываются только при заданном дедлайне; без дедлайна отображается число выполненных этапов.
- Данные привычек и целей остаются в локальном хранилище устройства. Облачная обратная связь не добавлялась.

## Navigation and card deck update
- Added a Telegram-style bottom navigation drag interaction: the selection capsule follows the pointer continuously and the selected tab opens on release.
- The moving selection indicator uses theme variables so it remains visible in both light and dark themes.
- Habit and goal cards now show a deeper layered deck in the idle state, with multiple offset backing cards.
- Goals can be browsed with horizontal swipes, like the habit deck.
