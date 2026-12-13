# Advanced Variables — продвинутое расширение для Scratch

Расширение даёт **гораздо более мощное управление переменными**, чем стандартные блоки Scratch: типы данных, списки и словари как в настоящих языках программирования, история изменений с отменой, область видимости, экспорт/импорт в JSON и события при изменении.

## Как подключить

### В Scratch (scratch.mit.edu)
1. Откройте проект в Scratch
2. Внизу слева нажмите **«Добавить расширение»** (синяя кнопка с плюсом)
3. В самом низу списка выберите **«Загрузить расширение из файла»** (Load extension from file)
4. Выберите файл **`advanced-variables.js`** из этой папки
5. Слева появится новая категория блоков **«Advanced Variables»** (оранжевая)

### В TurboWarp (turbowarp.org/editor) — удобнее для отладки
1. Откройте https://turbowarp.org/editor
2. **«Добавить расширение» → «Загрузить расширение из файла»**
3. Выберите `advanced-variables.js`

> ⚠️ Важно: расширение загружается как файл, а не по ссылке. Если вы сохраните проект в Scratch и откроете его на другом компьютере, расширение нужно будет загрузить заново — это ограничение самого Scratch. В TurboWarp проекты с внешними расширениями тоже требуют повторной загрузки файла.

---

## Быстрая навигация по блокам

В палитре блоки разделены заголовками: **Переменные**, **Списки**, **Словари**, **Текст**, **Математика**, **Текст → список**, **Условия**, **JSON и события**. Это под-разделы внутри одной категории `Advanced Variables`, чтобы не пришлось загружать несколько расширений.

## Что умеет расширение

### 1. Типы переменных
Стандартный Scratch не различает типы. Здесь переменная может быть:
- **number** — число (`score = 100`)
- **text** — строка (`name = "Hero"`)
- **boolean** — да/нет (`alive = true`)
- **list** — список (`inventory = ["apple", "sword"]`)
- **dictionary** — словарь / объект (`player = {"name":"Hero","hp":80}`)

Блоки:
- `create variable [score] = [0] type [number] scope [global]` — создать с типом
- `variable [score] scope [global]` — получить значение
- `set variable [score] to [150] scope [global]` — присвоить (тип сохраняется)
- `type of variable [score]` — узнать тип
- `convert variable [score] to [text]` — преобразовать тип
- `delete variable [score]`, `variable [score] exists?`
- `rename variable [score] to [points]`
- `copy variable [score] to [backup]`
- `swap variables [a] and [b]` — обменять значения
- `reset variable [score]` — сбросить к значению по умолчанию (0 / "" / false / [] / {})
- `delete all variables`
- `all variable names` — список всех имён

### 2. Область видимости (scope) — глобальные и локальные
У каждой переменной есть параметр **scope**:
- **global (all sprites)** — одна переменная на весь проект
- **this sprite only** — у каждого спрайта своя копия (удобно для врагов, монет, пуль: у каждого свой `hp`, `score`, `speed`)

### 3. История и отмена
Каждое изменение запоминается (до 100 шагов):
- `undo last change of variable [score]` — отменить последнее изменение
- `change variable [score] by [1] and get result` — изменить и сразу вернуть новое значение (удобно в формулах)

### 4. Продвинутые списки
- `add [apple] to list [inventory]`
- `remove and get last item of list [inventory]` (pop)
- `insert [apple] at position [2] in list [inventory]`
- `remove item [1] from list [inventory]`
- `item [1] of list [inventory]`, `set item [1] of list [inventory] to [banana]`
- `length of list [inventory]`, `index of [apple] in list [inventory]`
- `list [inventory] contains [apple]?`
- `sort list [inventory] [ascending]`, `reverse list`, `shuffle list`
- `join list [inventory] with [, ]` — склеить в строку
- `copy items [1] to [3] of list [inventory] to list [part]` — срез списка
- `clear list [inventory]`

### 5. Словари (как объекты в JavaScript / Python)
Идеальны для персонажей, предметов, настроек:
- `set key [hp] of dictionary [player] to [80]`
- `key [hp] of dictionary [player]` — получить
- `dictionary [player] has key [hp]?`
- `delete key [hp] from dictionary [player]`
- `keys of dictionary [player]`, `values of dictionary [player]`
- `number of keys in dictionary [player]`, `clear dictionary [player]`

Пример: словарь `player` хранит `name`, `hp`, `level`, `x`, `y` в одной переменной вместо пяти отдельных.

### 6. Строки и числа
- `length of variable [name]`
- `substring of [name] from [1] to [3]`
- `replace [a] with [o] in variable [name]`
- `make variable [name] [uppercase]`, `trim variable [name]`
- `variable [name] [starts with] [He]?`, `variable [name] contains [ero]?`
- `split variable [text] by [ ] into list [words]` — разбить строку в список
- `apply [+] [10] to variable [score]` — `+ - * / % ^ min max sqrt abs floor ceil round`
- `variable [score] [+] [10]` — репортёр для формул
- `clamp variable [health] between [0] and [100]` — ограничить диапазон (очень полезно для HP/шкал)
- `set variable [dice] to random between [1] and [6]`

### 7. Условия и проверки
- `variable [score] [>] [100]?` — `= > < >= <= !=` (числа сравниваются как числа)
- `variable [score] between [0] and [100]?`
- `variable [name] is empty?`, `variable [score] is number?`

### 8. Экспорт / импорт и события
- `export variables as JSON` — все переменные одной строкой, например:
  ```json
  {"score":{"type":"number","value":150},"player":{"type":"dictionary","value":{"name":"Hero","hp":80}}}
  ```
  Можно сохранить в обычную переменную Scratch и загрузить позже.
- `import variables from JSON [...]` — восстановить из такой строки
- `when variable [score] changes` — **шапка-событие**: скрипт запускается, когда переменная изменилась (обновить HUD, сыграть звук, сохранить игру)
- `variable [score] changed?` — проверка внутри цикла

---

## Примеры проектов

### Игра: здоровье игрока (словарь + clamp)
```
create variable [player] type [dictionary]
set key [hp] of dictionary [player] to [100]
set key [name] of dictionary [player] to [Hero]

when [space] pressed
  change variable [hp] ... // через словарь:
  set key [hp] of dictionary [player] to (key [hp] of dictionary [player] - 10)
  clamp ... // или вручную: если hp < 0, то 0
  say (join [HP: ] (key [hp] of dictionary [player]))
```

### Инвентарь (список)
```
create variable [inventory] type [list]
add [sword] to list [inventory]
add [shield] to list [inventory]
say (join list [inventory] with [, ])   // sword, shield
if <list [inventory] contains [sword]?> then say [Боец!]
sort list [inventory] [ascending]
```

### Монеты с локальными переменными
Каждый спрайт-монета имеет свой `value`:
```
create variable [value] = [10] type [number] scope [this sprite only]
when I receive [collect]
  change variable [value] by [0] ... // читаем своё значение
  change [global score] by (variable [value] scope [this sprite only])
```

### Автосохранение
```
when I receive [save]
  set [saveData] to (export variables as JSON)   // обычная переменная Scratch

when I receive [load]
  import variables from JSON (saveData)
```

---

## Ограничения

- Переменные расширения **не видны** в стандартных блоках Scratch и наоборот — это две отдельные системы. Для вывода на экран используйте блок `variable [score]` из расширения внутри `say`.
- Списки и словари при чтении через `variable [...]` возвращаются как JSON-строка, например `["apple","sword"]`. Для работы с отдельными элементами используйте специальные блоки списков/словарей.
- Имена переменных — это строки, поэтому `score` и `Score` — разные переменные.
- В Scratch проект с этим расширением при открытии на другом устройстве попросит загрузить расширение заново.

## Файлы

- `advanced-variables.js` — само расширение (единственный нужный файл)
- `README-Advanced-Variables.md` — эта инструкция

Если нужно, могу добавить: сохранение в localStorage, переменные-таблицы (2D-списки), таймеры/замер времени для переменных, или русскую версию названий блоков.

---

## Иконка расширения

У расширения есть собственная иконка: оранжевый скруглённый квадрат с белой буквой **x**, а также подсказки типов — `{}` (словарь) и `[]` (список).

В коде расширения (`getInfo()`) заданы три поля, поэтому иконка отображается везде:

| Поле | Где отображается |
|---|---|
| `iconURI` | В галерее расширений Scratch / TurboWarp (карточка расширения) |
| `menuIconURI` | В палитре блоков — иконка слева от названия категории «Advanced Variables» вместо обычного цветного кружка |
| `blockIconURI` | **На каждом блоке** расширения — маленький значок на левом краю блока |

Иконка встроена в файл как `data:image/png;base64,...`, поэтому отдельный файл не нужен — достаточно загрузить только `advanced-variables.js`.

Отдельные файлы иконки (для предпросмотра или использования в галерее):
- `icon-256.png` — PNG 256×256
- `icon.svg` — векторная SVG-версия
- `icon-48.png` — маленькая версия для блоков
