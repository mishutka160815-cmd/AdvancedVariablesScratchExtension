// Продвинутые переменные — русская версия для Scratch / TurboWarp
// Автор: расширение для Scratch 3.0
// Как подключить: Scratch -> Добавить расширение -> Загрузить расширение из файла -> выбрать этот файл
// Также работает в TurboWarp: https://turbowarp.org/editor

(function (Scratch) {
  'use strict';

  if (!Scratch.extensions || !Scratch.extensions.register) {
    console.error('Advanced Variables: Scratch.extensions.register не найден');
    return;
  }

  const TYPE_NUMBER = 'number';
  const TYPE_STRING = 'string';
  const TYPE_BOOLEAN = 'boolean';
  const TYPE_LIST = 'list';
  const TYPE_DICT = 'dictionary';

  class AdvancedVariables {
    constructor(runtime) {
      this.runtime = runtime;
      // Хранилище: Map<name, {type, value}>
      this.globalVars = new Map();
      // Локальные переменные: Map<targetId, Map<name, {type, value}>>
      this.localVars = new Map();
      // История изменений: Map<scopeKey, Array<value>>
      this.history = new Map();
      // Снимки для блоков "когда переменная изменится"
      this.snapshots = new Map();
      this.changedSnapshots = new Map();
    }

    // ---------- Вспомогательные методы ----------

    _scopeKey(util, scope) {
      if (scope === 'local' && util && util.target) {
        return 'local:' + util.target.id;
      }
      return 'global';
    }

    _store(util, scope) {
      if (scope === 'local' && util && util.target) {
        const id = util.target.id;
        if (!this.localVars.has(id)) this.localVars.set(id, new Map());
        return this.localVars.get(id);
      }
      return this.globalVars;
    }

    _clone(value) {
      if (Array.isArray(value)) return value.slice();
      if (value && typeof value === 'object') return JSON.parse(JSON.stringify(value));
      return value;
    }

    _convert(value, type) {
      switch (type) {
        case TYPE_NUMBER: {
          const n = Number(value);
          return Number.isNaN(n) ? 0 : n;
        }
        case TYPE_STRING:
          if (Array.isArray(value)) return value.join(',');
          if (value && typeof value === 'object') return JSON.stringify(value);
          return String(value == null ? '' : value);
        case TYPE_BOOLEAN:
          if (typeof value === 'boolean') return value;
          if (typeof value === 'number') return value !== 0;
          return String(value).toLowerCase() === 'true' || String(value) === '1';
        case TYPE_LIST:
          if (Array.isArray(value)) return value.slice();
          if (typeof value === 'string' && value.trim().startsWith('[')) {
            try { const p = JSON.parse(value); if (Array.isArray(p)) return p; } catch (e) {}
          }
          return value === '' || value == null ? [] : [value];
        case TYPE_DICT:
          if (value && typeof value === 'object' && !Array.isArray(value)) return Object.assign({}, value);
          if (typeof value === 'string' && value.trim().startsWith('{')) {
            try { const p = JSON.parse(value); if (p && typeof p === 'object') return p; } catch (e) {}
          }
          return {};
        default:
          return value;
      }
    }

    _inferType(value) {
      if (Array.isArray(value)) return TYPE_LIST;
      if (value && typeof value === 'object') return TYPE_DICT;
      if (typeof value === 'boolean') return TYPE_BOOLEAN;
      if (typeof value === 'number') return TYPE_NUMBER;
      // Строка, которая выглядит как число, — всё равно текст, если пришла строкой из Scratch
      return TYPE_STRING;
    }

    _defaultFor(type) {
      switch (type) {
        case TYPE_NUMBER: return 0;
        case TYPE_STRING: return '';
        case TYPE_BOOLEAN: return false;
        case TYPE_LIST: return [];
        case TYPE_DICT: return {};
        default: return '';
      }
    }

    _getEntry(name, util, scope) {
      const store = this._store(util, scope);
      return store.get(String(name));
    }

    _pushHistory(name, util, scope) {
      const entry = this._getEntry(name, util, scope);
      if (!entry) return;
      const key = this._scopeKey(util, scope) + ':' + String(name);
      if (!this.history.has(key)) this.history.set(key, []);
      const stack = this.history.get(key);
      stack.push(this._clone(entry.value));
      if (stack.length > 100) stack.shift(); // не храним больше 100 шагов
    }

    _setEntry(name, value, type, util, scope, pushHistory = true) {
      const store = this._store(util, scope);
      const key = String(name);
      if (pushHistory && store.has(key)) this._pushHistory(key, util, scope);
      store.set(key, { type: type, value: this._clone(value) });
    }

    _ensureList(name, util, scope) {
      const store = this._store(util, scope);
      const key = String(name);
      let entry = store.get(key);
      if (!entry) {
        entry = { type: TYPE_LIST, value: [] };
        store.set(key, entry);
      } else if (entry.type !== TYPE_LIST) {
        entry = { type: TYPE_LIST, value: this._convert(entry.value, TYPE_LIST) };
        store.set(key, entry);
      }
      return entry;
    }

    _ensureDict(name, util, scope) {
      const store = this._store(util, scope);
      const key = String(name);
      let entry = store.get(key);
      if (!entry) {
        entry = { type: TYPE_DICT, value: {} };
        store.set(key, entry);
      } else if (entry.type !== TYPE_DICT) {
        entry = { type: TYPE_DICT, value: this._convert(entry.value, TYPE_DICT) };
        store.set(key, entry);
      }
      return entry;
    }

    _displayValue(entry) {
      if (!entry) return '';
      if (entry.type === TYPE_LIST) return JSON.stringify(entry.value);
      if (entry.type === TYPE_DICT) return JSON.stringify(entry.value);
      return entry.value;
    }

    _applyMath(current, op, value) {
      const a = Number(current) || 0;
      const b = Number(value) || 0;
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? 0 : a / b;
        case '%': return b === 0 ? 0 : a % b;
        case '^': return Math.pow(a, b);
        case 'min': return Math.min(a, b);
        case 'max': return Math.max(a, b);
        case 'sqrt': return Math.sqrt(Math.abs(a));
        case 'abs': return Math.abs(a);
        case 'floor': return Math.floor(a);
        case 'ceil': return Math.ceil(a);
        case 'round': return Math.round(a);
        default: return a;
      }
    }

    _snapshotKey(name, util, scope) {
      return this._scopeKey(util, scope) + ':' + String(name);
    }

    // ---------- Основные блоки ----------

    createVar(args, util) {
      const type = args.TYPE || TYPE_NUMBER;
      const value = (type === TYPE_LIST || type === TYPE_DICT)
        ? this._defaultFor(type)
        : this._convert(args.VALUE, type);
      this._setEntry(args.NAME, value, type, util, args.SCOPE, false);
    }

    setVar(args, util) {
      const existing = this._getEntry(args.NAME, util, args.SCOPE);
      if (existing) {
        const value = this._convert(args.VALUE, existing.type);
        this._setEntry(args.NAME, value, existing.type, util, args.SCOPE, true);
      } else {
        // Переменная ещё не создана — выводим тип автоматически
        const type = this._inferType(args.VALUE);
        // Если значение — строка с числом, сохраним как число для удобства
        const finalType = (type === TYPE_STRING && args.VALUE !== '' && !Number.isNaN(Number(args.VALUE)) && String(args.VALUE).trim() !== '')
          ? TYPE_NUMBER : type;
        const value = this._convert(args.VALUE, finalType);
        this._setEntry(args.NAME, value, finalType, util, args.SCOPE, false);
      }
    }

    getVar(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      return this._displayValue(entry);
    }

    deleteVar(args, util) {
      const store = this._store(util, args.SCOPE);
      store.delete(String(args.NAME));
    }

    varExists(args, util) {
      return !!this._getEntry(args.NAME, util, args.SCOPE);
    }

    renameVar(args, util) {
      const store = this._store(util, args.SCOPE);
      const oldName = String(args.OLD);
      const newName = String(args.NEW);
      if (store.has(oldName) && oldName !== newName) {
        store.set(newName, store.get(oldName));
        store.delete(oldName);
      }
    }

    copyVar(args, util) {
      const src = this._getEntry(args.SRC, util, args.SCOPE);
      if (src) {
        this._setEntry(args.DST, this._clone(src.value), src.type, util, args.SCOPE, true);
      } else {
        this._setEntry(args.DST, '', TYPE_STRING, util, args.SCOPE, true);
      }
    }

    swapVars(args, util) {
      const store = this._store(util, args.SCOPE);
      const a = store.get(String(args.A));
      const b = store.get(String(args.B));
      if (a) this._pushHistory(args.A, util, args.SCOPE);
      if (b) this._pushHistory(args.B, util, args.SCOPE);
      if (a && b) {
        store.set(String(args.A), { type: b.type, value: this._clone(b.value) });
        store.set(String(args.B), { type: a.type, value: this._clone(a.value) });
      } else if (a && !b) {
        store.set(String(args.B), { type: a.type, value: this._clone(a.value) });
        store.delete(String(args.A));
      } else if (!a && b) {
        store.set(String(args.A), { type: b.type, value: this._clone(b.value) });
        store.delete(String(args.B));
      }
    }

    changeVarBy(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? Number(entry.value) || 0 : 0;
      const delta = Number(args.VALUE) || 0;
      this._setEntry(args.NAME, current + delta, TYPE_NUMBER, util, args.SCOPE, true);
    }

    changeAndGet(args, util) {
      this.changeVarBy(args, util);
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      return entry ? entry.value : 0;
    }

    resetVar(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const type = entry ? entry.type : TYPE_NUMBER;
      this._setEntry(args.NAME, this._defaultFor(type), type, util, args.SCOPE, true);
    }

    clearAll(args, util) {
      const store = this._store(util, args.SCOPE);
      store.clear();
    }

    varType(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      return entry ? entry.type : 'undefined';
    }

    convertVar(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return;
      const newValue = this._convert(entry.value, args.TYPE);
      this._setEntry(args.NAME, newValue, args.TYPE, util, args.SCOPE, true);
    }

    undoVar(args, util) {
      const key = this._scopeKey(util, args.SCOPE) + ':' + String(args.NAME);
      const stack = this.history.get(key);
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (stack && stack.length > 0 && entry) {
        const prev = stack.pop();
        const store = this._store(util, args.SCOPE);
        store.set(String(args.NAME), { type: entry.type, value: this._clone(prev) });
      }
    }

    listAllVars(args, util) {
      const store = this._store(util, args.SCOPE);
      return Array.from(store.keys()).join(', ');
    }

    // ---------- Списки ----------

    listPush(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value.push(args.VALUE);
    }

    listPop(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      if (entry.value.length === 0) return '';
      this._pushHistory(args.NAME, util, args.SCOPE);
      return entry.value.pop();
    }

    listInsert(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      let pos = Math.floor(Number(args.POS)) || 1;
      pos = Math.max(1, Math.min(pos, entry.value.length + 1));
      entry.value.splice(pos - 1, 0, args.VALUE);
    }

    listRemoveAt(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      const pos = Math.floor(Number(args.POS)) || 1;
      if (pos >= 1 && pos <= entry.value.length) {
        this._pushHistory(args.NAME, util, args.SCOPE);
        entry.value.splice(pos - 1, 1);
      }
    }

    listGet(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_LIST) return '';
      const pos = Math.floor(Number(args.POS)) || 1;
      return entry.value[pos - 1] !== undefined ? entry.value[pos - 1] : '';
    }

    listSet(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      const pos = Math.floor(Number(args.POS)) || 1;
      if (pos >= 1 && pos <= entry.value.length) {
        this._pushHistory(args.NAME, util, args.SCOPE);
        entry.value[pos - 1] = args.VALUE;
      }
    }

    listLength(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_LIST) return 0;
      return entry.value.length;
    }

    listIndexOf(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_LIST) return 0;
      const idx = entry.value.findIndex(v => String(v) === String(args.VALUE));
      return idx === -1 ? 0 : idx + 1;
    }

    listSort(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      const allNumbers = entry.value.every(v => !Number.isNaN(Number(v)) && String(v).trim() !== '');
      entry.value.sort((a, b) => {
        let cmp;
        if (allNumbers) cmp = Number(a) - Number(b);
        else cmp = String(a).localeCompare(String(b));
        return args.ORDER === 'descending' ? -cmp : cmp;
      });
    }

    listReverse(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value.reverse();
    }

    listShuffle(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      for (let i = entry.value.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = entry.value[i];
        entry.value[i] = entry.value[j];
        entry.value[j] = tmp;
      }
    }

    listJoin(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_LIST) return '';
      return entry.value.join(args.SEP == null ? '' : String(args.SEP));
    }

    listClear(args, util) {
      const entry = this._ensureList(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value = [];
    }

    listContains(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_LIST) return false;
      return entry.value.some(v => String(v) === String(args.VALUE));
    }

    listSliceToVar(args, util) {
      const src = this._getEntry(args.SRC, util, args.SCOPE);
      if (!src || src.type !== TYPE_LIST) return;
      let start = Math.floor(Number(args.START)) || 1;
      let end = Math.floor(Number(args.END)) || src.value.length;
      start = Math.max(1, start);
      end = Math.min(src.value.length, end);
      const slice = end >= start ? src.value.slice(start - 1, end) : [];
      this._setEntry(args.DST, slice, TYPE_LIST, util, args.SCOPE, true);
    }

    // ---------- Словари ----------

    dictSet(args, util) {
      const entry = this._ensureDict(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value[String(args.KEY)] = args.VALUE;
    }

    dictGet(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return '';
      const v = entry.value[String(args.KEY)];
      return v !== undefined ? v : '';
    }

    dictDelete(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return;
      this._pushHistory(args.NAME, util, args.SCOPE);
      delete entry.value[String(args.KEY)];
    }

    dictHas(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return false;
      return Object.prototype.hasOwnProperty.call(entry.value, String(args.KEY));
    }

    dictKeys(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return '';
      return Object.keys(entry.value).join(', ');
    }

    dictValues(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return '';
      return Object.values(entry.value).join(', ');
    }

    dictClear(args, util) {
      const entry = this._ensureDict(args.NAME, util, args.SCOPE);
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value = {};
    }

    dictLength(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry || entry.type !== TYPE_DICT) return 0;
      return Object.keys(entry.value).length;
    }

    // ---------- Строки и числа ----------

    varLength(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return 0;
      if (entry.type === TYPE_LIST) return entry.value.length;
      if (entry.type === TYPE_DICT) return Object.keys(entry.value).length;
      return String(entry.value).length;
    }

    varSubstring(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const str = entry ? String(this._displayValue(entry)) : '';
      let start = Math.floor(Number(args.START)) || 1;
      let end = Math.floor(Number(args.END)) || str.length;
      start = Math.max(1, start);
      end = Math.min(str.length, end);
      if (end < start) return '';
      return str.slice(start - 1, end);
    }

    varReplace(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return;
      this._pushHistory(args.NAME, util, args.SCOPE);
      const str = String(this._displayValue(entry));
      const oldStr = String(args.OLD);
      entry.value = oldStr === '' ? str : str.split(oldStr).join(String(args.NEW));
      if (entry.type === TYPE_NUMBER) entry.value = this._convert(entry.value, TYPE_NUMBER);
      else if (entry.type !== TYPE_LIST && entry.type !== TYPE_DICT) entry.value = String(entry.value);
    }

    varUpperLower(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return;
      this._pushHistory(args.NAME, util, args.SCOPE);
      const str = String(this._displayValue(entry));
      entry.value = args.CASE === 'upper' ? str.toUpperCase() : str.toLowerCase();
    }

    varTrim(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return;
      this._pushHistory(args.NAME, util, args.SCOPE);
      entry.value = String(this._displayValue(entry)).trim();
    }

    varStartsEnds(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const str = entry ? String(this._displayValue(entry)) : '';
      const val = String(args.VALUE);
      return args.POS === 'starts' ? str.startsWith(val) : str.endsWith(val);
    }

    varContains(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const str = entry ? String(this._displayValue(entry)) : '';
      return str.includes(String(args.VALUE));
    }

    applyMath(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? entry.value : 0;
      const result = this._applyMath(current, args.OP, args.VALUE);
      this._setEntry(args.NAME, result, TYPE_NUMBER, util, args.SCOPE, true);
    }

    varMathReporter(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? entry.value : 0;
      return this._applyMath(current, args.OP, args.VALUE);
    }

    clampVar(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? Number(entry.value) || 0 : 0;
      const min = Number(args.MIN) || 0;
      const max = Number(args.MAX) || 0;
      const lo = Math.min(min, max);
      const hi = Math.max(min, max);
      const result = Math.min(hi, Math.max(lo, current));
      this._setEntry(args.NAME, result, TYPE_NUMBER, util, args.SCOPE, true);
    }

    randomVar(args, util) {
      const min = Number(args.MIN) || 0;
      const max = Number(args.MAX) || 0;
      const lo = Math.min(min, max);
      const hi = Math.max(min, max);
      let result = lo + Math.random() * (hi - lo);
      if (Number.isInteger(lo) && Number.isInteger(hi)) result = Math.floor(result);
      this._setEntry(args.NAME, result, TYPE_NUMBER, util, args.SCOPE, true);
    }

    splitVar(args, util) {
      const entry = this._getEntry(args.SRC, util, args.SCOPE);
      const str = entry ? String(this._displayValue(entry)) : '';
      const sep = String(args.SEP);
      const parts = sep === '' ? str.split('') : str.split(sep);
      this._setEntry(args.DST, parts, TYPE_LIST, util, args.SCOPE, true);
    }

    // ---------- Условия ----------

    varCompare(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const a = entry ? entry.value : '';
      const b = args.VALUE;
      // Если обе стороны — числа, сравниваем как числа
      const aNum = Number(a);
      const bNum = Number(b);
      const bothNum = !Number.isNaN(aNum) && !Number.isNaN(bNum) && String(a).trim() !== '' && String(b).trim() !== '';
      const left = bothNum ? aNum : String(a);
      const right = bothNum ? bNum : String(b);
      switch (args.COND) {
        case '=': return left == right; // eslint-disable-line eqeqeq
        case '!=': return left != right; // eslint-disable-line eqeqeq
        case '>': return left > right;
        case '<': return left < right;
        case '>=': return left >= right;
        case '<=': return left <= right;
        default: return false;
      }
    }

    varBetween(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const v = entry ? Number(entry.value) || 0 : 0;
      const min = Number(args.MIN) || 0;
      const max = Number(args.MAX) || 0;
      const lo = Math.min(min, max);
      const hi = Math.max(min, max);
      return v >= lo && v <= hi;
    }

    varIsEmpty(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return true;
      if (entry.type === TYPE_LIST) return entry.value.length === 0;
      if (entry.type === TYPE_DICT) return Object.keys(entry.value).length === 0;
      return String(entry.value) === '';
    }

    varIsNumber(args, util) {
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      if (!entry) return false;
      if (entry.type === TYPE_NUMBER) return true;
      return !Number.isNaN(Number(entry.value)) && String(entry.value).trim() !== '';
    }

    // ---------- Экспорт / импорт ----------

    exportVars(args, util) {
      const store = this._store(util, args.SCOPE);
      const obj = {};
      store.forEach((entry, name) => {
        obj[name] = { type: entry.type, value: entry.value };
      });
      return JSON.stringify(obj);
    }

    importVars(args, util) {
      let obj;
      try {
        obj = JSON.parse(String(args.JSON));
      } catch (e) {
        return;
      }
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(name => {
        const item = obj[name];
        if (item && typeof item === 'object' && 'type' in item && 'value' in item) {
          this._setEntry(name, item.value, item.type, util, args.SCOPE, false);
        } else {
          const type = this._inferType(item);
          this._setEntry(name, item, type, util, args.SCOPE, false);
        }
      });
    }

    // ---------- События ----------

    whenVarChanges(args, util) {
      const key = this._snapshotKey(args.NAME, util, args.SCOPE);
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? JSON.stringify(entry) : '__undefined__';
      if (!this.snapshots.has(key)) {
        this.snapshots.set(key, current);
        return false;
      }
      if (this.snapshots.get(key) !== current) {
        this.snapshots.set(key, current);
        return true;
      }
      return false;
    }

    varChanged(args, util) {
      const key = this._snapshotKey(args.NAME, util, args.SCOPE);
      const entry = this._getEntry(args.NAME, util, args.SCOPE);
      const current = entry ? JSON.stringify(entry) : '__undefined__';
      if (!this.changedSnapshots.has(key)) {
        this.changedSnapshots.set(key, current);
        return false;
      }
      if (this.changedSnapshots.get(key) !== current) {
        this.changedSnapshots.set(key, current);
        return true;
      }
      return false;
    }

    // ---------- Описание расширения ----------

    getInfo() {
      return {
        id: 'advancedVariables',
        name: 'Продвинутые переменные',
        color1: '#FF8C1A',
        color2: '#DB6E00',
        // Иконка расширения (галерея расширений в Scratch / TurboWarp)
        iconURI: 'data:image/png;base64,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',
        // Иконка в меню категорий блоков (кружок слева от названия категории)
        menuIconURI: 'data:image/png;base64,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',
        // Иконка на каждом блоке расширения (маленький значок на левом краю блока)
        blockIconURI: 'data:image/png;base64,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',
        blocks: [
          { blockType: 'label', text: 'ПЕРЕМЕННЫЕ' },
          // --- Создание и базовые операции ---
          {
            opcode: 'createVar',
            blockType: 'command',
            text: 'создать переменную [NAME] = [VALUE], тип [TYPE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              VALUE: { type: 'string', defaultValue: '0' },
              TYPE: { type: 'string', menu: 'typeMenu', defaultValue: 'number' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'setVar',
            blockType: 'command',
            text: 'задать переменной [NAME] значение [VALUE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              VALUE: { type: 'string', defaultValue: '0' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'getVar',
            blockType: 'reporter',
            text: 'значение переменной [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'deleteVar',
            blockType: 'command',
            text: 'удалить переменную [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varExists',
            blockType: 'Boolean',
            text: 'переменная [NAME] существует? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'renameVar',
            blockType: 'command',
            text: 'переименовать переменную [OLD] в [NEW], область [SCOPE]',
            arguments: {
              OLD: { type: 'string', defaultValue: 'счёт' },
              NEW: { type: 'string', defaultValue: 'очки' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'copyVar',
            blockType: 'command',
            text: 'скопировать переменную [SRC] в [DST], область [SCOPE]',
            arguments: {
              SRC: { type: 'string', defaultValue: 'счёт' },
              DST: { type: 'string', defaultValue: 'копия' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'swapVars',
            blockType: 'command',
            text: 'поменять местами переменные [A] и [B], область [SCOPE]',
            arguments: {
              A: { type: 'string', defaultValue: 'а' },
              B: { type: 'string', defaultValue: 'б' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'changeVarBy',
            blockType: 'command',
            text: 'изменить переменную [NAME] на [VALUE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              VALUE: { type: 'number', defaultValue: 1 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'changeAndGet',
            blockType: 'reporter',
            text: 'изменить [NAME] на [VALUE] и вернуть результат, область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              VALUE: { type: 'number', defaultValue: 1 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'resetVar',
            blockType: 'command',
            text: 'сбросить переменную [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'clearAll',
            blockType: 'command',
            text: 'удалить все переменные, область [SCOPE]',
            arguments: {
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varType',
            blockType: 'reporter',
            text: 'тип переменной [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'convertVar',
            blockType: 'command',
            text: 'преобразовать переменную [NAME] в [TYPE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              TYPE: { type: 'string', menu: 'typeMenu', defaultValue: 'string' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'undoVar',
            blockType: 'command',
            text: 'отменить последнее изменение [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listAllVars',
            blockType: 'reporter',
            text: 'список имён переменных, область [SCOPE]',
            arguments: {
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },

          { blockType: 'label', text: 'СПИСКИ' },
          // --- Списки ---
          {
            opcode: 'listPush',
            blockType: 'command',
            text: 'добавить [VALUE] в список [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              VALUE: { type: 'string', defaultValue: 'яблоко' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listPop',
            blockType: 'reporter',
            text: 'удалить и вернуть последний элемент списка [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listInsert',
            blockType: 'command',
            text: 'вставить [VALUE] на позицию [POS] в список [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              VALUE: { type: 'string', defaultValue: 'яблоко' },
              POS: { type: 'number', defaultValue: 1 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listRemoveAt',
            blockType: 'command',
            text: 'удалить элемент [POS] из списка [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              POS: { type: 'number', defaultValue: 1 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listGet',
            blockType: 'reporter',
            text: 'элемент [POS] списка [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              POS: { type: 'number', defaultValue: 1 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listSet',
            blockType: 'command',
            text: 'задать элемент [POS] списка [NAME] как [VALUE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              POS: { type: 'number', defaultValue: 1 },
              VALUE: { type: 'string', defaultValue: 'банан' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listLength',
            blockType: 'reporter',
            text: 'длина списка [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listIndexOf',
            blockType: 'reporter',
            text: 'позиция [VALUE] в списке [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              VALUE: { type: 'string', defaultValue: 'яблоко' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listSort',
            blockType: 'command',
            text: 'сортировать список [NAME] [ORDER], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              ORDER: { type: 'string', menu: 'orderMenu', defaultValue: 'ascending' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listReverse',
            blockType: 'command',
            text: 'перевернуть список [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listShuffle',
            blockType: 'command',
            text: 'перемешать список [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listJoin',
            blockType: 'reporter',
            text: 'объединить элементы списка [NAME] через [SEP], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SEP: { type: 'string', defaultValue: ', ' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listClear',
            blockType: 'command',
            text: 'очистить список [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listContains',
            blockType: 'Boolean',
            text: 'список [NAME] содержит [VALUE]? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'инвентарь' },
              VALUE: { type: 'string', defaultValue: 'яблоко' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'listSliceToVar',
            blockType: 'command',
            text: 'скопировать элементы с [START] по [END] из [SRC] в список [DST], область [SCOPE]',
            arguments: {
              SRC: { type: 'string', defaultValue: 'инвентарь' },
              DST: { type: 'string', defaultValue: 'часть' },
              START: { type: 'number', defaultValue: 1 },
              END: { type: 'number', defaultValue: 3 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },

          { blockType: 'label', text: 'СЛОВАРИ' },
          // --- Словари ---
          {
            opcode: 'dictSet',
            blockType: 'command',
            text: 'задать [VALUE] для ключа [KEY] словаря [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              KEY: { type: 'string', defaultValue: 'имя' },
              VALUE: { type: 'string', defaultValue: 'Герой' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictGet',
            blockType: 'reporter',
            text: 'значение ключа [KEY] словаря [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              KEY: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictDelete',
            blockType: 'command',
            text: 'удалить ключ [KEY] из словаря [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              KEY: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictHas',
            blockType: 'Boolean',
            text: 'в словаре [NAME] есть ключ [KEY]? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              KEY: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictKeys',
            blockType: 'reporter',
            text: 'ключи словаря [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictValues',
            blockType: 'reporter',
            text: 'значения словаря [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictClear',
            blockType: 'command',
            text: 'очистить словарь [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'dictLength',
            blockType: 'reporter',
            text: 'количество ключей в словаре [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'игрок' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },

          { blockType: 'label', text: 'ТЕКСТ' },
          // --- Строки и числа ---
          {
            opcode: 'varLength',
            blockType: 'reporter',
            text: 'длина текста в переменной [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varSubstring',
            blockType: 'reporter',
            text: 'часть текста из [NAME] с [START] по [END], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              START: { type: 'number', defaultValue: 1 },
              END: { type: 'number', defaultValue: 3 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varReplace',
            blockType: 'command',
            text: 'заменить [OLD] на [NEW] в переменной [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              OLD: { type: 'string', defaultValue: 'а' },
              NEW: { type: 'string', defaultValue: 'о' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varUpperLower',
            blockType: 'command',
            text: 'изменить регистр текста в [NAME]: [CASE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              CASE: { type: 'string', menu: 'caseMenu', defaultValue: 'upper' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varTrim',
            blockType: 'command',
            text: 'убрать пробелы по краям в [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varStartsEnds',
            blockType: 'Boolean',
            text: 'переменная [NAME] [POS] [VALUE]? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              POS: { type: 'string', menu: 'posMenu', defaultValue: 'starts' },
              VALUE: { type: 'string', defaultValue: 'Гер' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varContains',
            blockType: 'Boolean',
            text: 'текст переменной [NAME] содержит [VALUE]? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              VALUE: { type: 'string', defaultValue: 'рой' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          { blockType: 'label', text: 'МАТЕМАТИКА' },
          {
            opcode: 'applyMath',
            blockType: 'command',
            text: 'применить [OP] [VALUE] к переменной [NAME], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              OP: { type: 'string', menu: 'opMenu', defaultValue: '+' },
              VALUE: { type: 'number', defaultValue: 10 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varMathReporter',
            blockType: 'reporter',
            text: 'переменная [NAME] [OP] [VALUE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              OP: { type: 'string', menu: 'opMenu', defaultValue: '+' },
              VALUE: { type: 'number', defaultValue: 10 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'clampVar',
            blockType: 'command',
            text: 'ограничить [NAME] диапазоном от [MIN] до [MAX], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'здоровье' },
              MIN: { type: 'number', defaultValue: 0 },
              MAX: { type: 'number', defaultValue: 100 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'randomVar',
            blockType: 'command',
            text: 'задать [NAME] случайное число от [MIN] до [MAX], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'кубик' },
              MIN: { type: 'number', defaultValue: 1 },
              MAX: { type: 'number', defaultValue: 6 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          { blockType: 'label', text: 'ТЕКСТ → СПИСОК' },
          {
            opcode: 'splitVar',
            blockType: 'command',
            text: 'разбить текст из [SRC] по разделителю [SEP] в список [DST], область [SCOPE]',
            arguments: {
              SRC: { type: 'string', defaultValue: 'текст' },
              DST: { type: 'string', defaultValue: 'слова' },
              SEP: { type: 'string', defaultValue: ' ' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },

          { blockType: 'label', text: 'УСЛОВИЯ' },
          // --- Условия ---
          {
            opcode: 'varCompare',
            blockType: 'Boolean',
            text: 'переменная [NAME] [COND] [VALUE], область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              COND: { type: 'string', menu: 'condMenu', defaultValue: '=' },
              VALUE: { type: 'string', defaultValue: '100' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varBetween',
            blockType: 'Boolean',
            text: 'переменная [NAME] между [MIN] и [MAX]? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              MIN: { type: 'number', defaultValue: 0 },
              MAX: { type: 'number', defaultValue: 100 },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varIsEmpty',
            blockType: 'Boolean',
            text: 'переменная [NAME] пуста? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'имя' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varIsNumber',
            blockType: 'Boolean',
            text: 'переменная [NAME] — число? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },

          { blockType: 'label', text: 'JSON И СОБЫТИЯ' },
          // --- Экспорт / импорт / события ---
          {
            opcode: 'exportVars',
            blockType: 'reporter',
            text: 'экспортировать переменные в JSON, область [SCOPE]',
            arguments: {
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'importVars',
            blockType: 'command',
            text: 'импортировать переменные из JSON [JSON], область [SCOPE]',
            arguments: {
              JSON: { type: 'string', defaultValue: '{"счёт":{"type":"number","value":100}}' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'whenVarChanges',
            blockType: 'hat',
            text: 'когда переменная [NAME] изменится, область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          },
          {
            opcode: 'varChanged',
            blockType: 'Boolean',
            text: 'переменная [NAME] изменилась? область [SCOPE]',
            arguments: {
              NAME: { type: 'string', defaultValue: 'счёт' },
              SCOPE: { type: 'string', menu: 'scopeMenu', defaultValue: 'global' }
            }
          }
        ],
        menus: {
          typeMenu: {
            acceptReporters: false,
            items: [
              { text: 'число', value: 'number' },
              { text: 'текст', value: 'string' },
              { text: 'логическое (да/нет)', value: 'boolean' },
              { text: 'список', value: 'list' },
              { text: 'словарь', value: 'dictionary' }
            ]
          },
          scopeMenu: {
            acceptReporters: false,
            items: [
              { text: 'глобальная (все спрайты)', value: 'global' },
              { text: 'только этот спрайт', value: 'local' }
            ]
          },
          orderMenu: {
            acceptReporters: false,
            items: [
              { text: 'по возрастанию', value: 'ascending' },
              { text: 'по убыванию', value: 'descending' }
            ]
          },
          opMenu: {
            acceptReporters: false,
            items: [
              { text: '+', value: '+' },
              { text: '-', value: '-' },
              { text: '*', value: '*' },
              { text: '/', value: '/' },
              { text: 'остаток (%)', value: '%' },
              { text: 'степень (^)', value: '^' },
              { text: 'минимум', value: 'min' },
              { text: 'максимум', value: 'max' },
              { text: 'квадратный корень', value: 'sqrt' },
              { text: 'модуль числа', value: 'abs' },
              { text: 'округлить вниз', value: 'floor' },
              { text: 'округлить вверх', value: 'ceil' },
              { text: 'округлить', value: 'round' }
            ]
          },
          caseMenu: {
            acceptReporters: false,
            items: [
              { text: 'в ВЕРХНИЙ РЕГИСТР', value: 'upper' },
              { text: 'в нижний регистр', value: 'lower' }
            ]
          },
          posMenu: {
            acceptReporters: false,
            items: [
              { text: 'начинается с', value: 'starts' },
              { text: 'заканчивается на', value: 'ends' }
            ]
          },
          condMenu: {
            acceptReporters: false,
            items: [
              { text: '=', value: '=' },
              { text: '>', value: '>' },
              { text: '<', value: '<' },
              { text: '>=', value: '>=' },
              { text: '<=', value: '<=' },
              { text: '!=', value: '!=' }
            ]
          }
        }
      };
    }
  }

  Scratch.extensions.register(new AdvancedVariables());
})(Scratch);
