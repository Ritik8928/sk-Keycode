/* SK KeyCode — Isolated SQL.js WASM Web Worker (In-Memory Ephemeral SQLite) */
'use strict';

var SQL_WASM_BASE = 'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/';
var SQL_PROMISE = null;

function ensureSqlJs() {
  if (SQL_PROMISE) return SQL_PROMISE;
  importScripts(SQL_WASM_BASE + 'sql-wasm.js');
  if (typeof initSqlJs !== 'function') {
    throw new Error('sql.js WASM module failed to load.');
  }
  SQL_PROMISE = initSqlJs({
    locateFile: function (file) {
      return SQL_WASM_BASE + file;
    },
  });
  return SQL_PROMISE;
}

function formatAsciiTable(res) {
  if (!res || !res.columns || !res.columns.length) return '';
  var cols = res.columns;
  var rows = res.values || [];
  var widths = cols.map(function (c, idx) {
    var w = String(c).length;
    rows.forEach(function (r) {
      var valLen = String(r[idx] === null || r[idx] === undefined ? 'NULL' : r[idx]).length;
      if (valLen > w) w = valLen;
    });
    return Math.min(w, 42);
  });

  var pad = function (val, w) {
    var s = String(val === null || val === undefined ? 'NULL' : val);
    return s.length >= w ? s.slice(0, w) : s + new Array(w - s.length + 1).join(' ');
  };

  var sep = '+' + widths.map(function (w) { return new Array(w + 3).join('-'); }).join('+') + '+';
  var header = '| ' + cols.map(function (c, i) { return pad(c, widths[i]); }).join(' | ') + ' |';
  var body = rows.map(function (r) {
    return '| ' + r.map(function (v, i) { return pad(v, widths[i]); }).join(' | ') + ' |';
  });

  return [sep, header, sep].concat(body).concat([sep, '(' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + ')']).join('\n');
}

function seedDemoDatabase(db) {
  db.run(
    'CREATE TABLE admissions (id INTEGER PRIMARY KEY, full_name TEXT, course TEXT, batch TEXT, city TEXT, fees_paid INTEGER);' +
    "INSERT INTO admissions VALUES (1, 'Aarav Sharma', 'Full Stack', 'Evening', 'Panvel', 18000);" +
    "INSERT INTO admissions VALUES (2, 'Riya Patil', 'Python & DSA', 'Morning', 'Navi Mumbai', 15000);" +
    "INSERT INTO admissions VALUES (3, 'Kabir Verma', 'Java Programming', 'Evening', 'Kharghar', 14500);" +
    "INSERT INTO admissions VALUES (4, 'Neha Deshmukh', 'Data Science', 'Afternoon', 'Panvel', 22000);" +
    "INSERT INTO admissions VALUES (5, 'Zaid Khan', 'C & C++ Mastery', 'Morning', 'Kamothe', 12000);" +
    'CREATE TABLE courses (id INTEGER PRIMARY KEY, slug TEXT, title TEXT, duration TEXT, fee INTEGER);' +
    "INSERT INTO courses VALUES (1, 'full-stack', 'Full Stack Web Development', '6 Months', 18000);" +
    "INSERT INTO courses VALUES (2, 'python-dsa', 'Python & DSA', '4 Months', 15000);" +
    "INSERT INTO courses VALUES (3, 'java-oop', 'Java Programming', '3 Months', 14500);" +
    "INSERT INTO courses VALUES (4, 'c-cpp', 'C & C++ Foundation', '3 Months', 12000);" +
    "INSERT INTO courses VALUES (5, 'sql-db', 'SQL & Relational Databases', '2 Months', 9500);" +
    "UPDATE courses SET id = id WHERE 0;"
  );
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  var code = String(msg.code || '').trim();
  var start = performance.now();

  if (!code) {
    self.postMessage({
      ok: true,
      output: '(No SQL statements to execute)',
      runtimeMs: 0,
    });
    return;
  }

  ensureSqlJs()
    .then(function (SQL) {
      var db = new SQL.Database();
      try {
        seedDemoDatabase(db);
        var results = db.exec(code);
        var tables = results.map(function (r) {
          return {
            columns: r.columns || [],
            rows: (r.values || []).map(function (row) {
              return row.map(function (cell) {
                return cell === undefined ? null : cell;
              });
            }),
          };
        });
        var blocks = results.map(formatAsciiTable).filter(Boolean);
        var rowsModified = db.getRowsModified();
        var summaryText = '';
        if (!blocks.length) {
          summaryText = 'Query executed cleanly. Rows affected: ' + rowsModified;
          blocks.push(summaryText);
        } else if (rowsModified > 0) {
          summaryText = 'Query executed cleanly. Rows affected: ' + rowsModified;
        }
        self.postMessage({
          ok: true,
          output: blocks.join('\n\n'),
          tables: tables,
          summary: summaryText,
          stderr: '',
          runtimeMs: Math.round(performance.now() - start),
        });
      } finally {
        db.close();
      }
    })
    .catch(function (err) {
      self.postMessage({
        ok: false,
        output: '',
        stderr: err && err.message ? err.message : String(err),
        runtimeMs: Math.round(performance.now() - start),
      });
    });
};
