/* SK KeyCode — Monaco Editor AMD Loader with Accessible Textarea Fallback */
(function (global) {
  'use strict';

  var monacoPromise = null;
  var MONACO_VS = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs';

  function mapLang(lang) {
    var l = String(lang || 'javascript').toLowerCase();
    if (l === 'c') return 'c';
    if (l === 'cpp') return 'cpp';
    if (l === 'java') return 'java';
    if (l === 'python') return 'python';
    if (l === 'sql') return 'sql';
    return 'javascript';
  }

  function loadMonaco() {
    if (global.monaco && global.monaco.editor) return Promise.resolve(global.monaco);
    if (monacoPromise) return monacoPromise;

    monacoPromise = new Promise(function (resolve, reject) {
      var prevRequire = global.require;
      var s = document.createElement('script');
      s.src = MONACO_VS + '/loader.js';
      s.async = true;
      s.onload = function () {
        if (typeof global.require !== 'function') {
          return reject(new Error('Monaco loader unavailable'));
        }
        global.require.config({ paths: { vs: MONACO_VS } });
        global.require(['vs/editor/editor.main'], function () {
          if (global.monaco && global.monaco.editor) {
            resolve(global.monaco);
          } else {
            reject(new Error('Monaco editor main failed'));
          }
        }, reject);
      };
      s.onerror = function () {
        if (prevRequire) global.require = prevRequire;
        reject(new Error('Monaco CDN blocked or offline'));
      };
      document.head.appendChild(s);
    });

    return monacoPromise;
  }

  async function mountEditor(containerEl, options) {
    var opts = options || {};
    var value = String(opts.value || '');
    var language = mapLang(opts.language || 'javascript');
    var heightPx = opts.height || 430;
    var onChange = typeof opts.onChange === 'function' ? opts.onChange : null;

    containerEl.style.height = heightPx + 'px';
    containerEl.innerHTML = '';

    // Start immediately with an interactive accessible code textarea so typing works with zero delay
    var ta = document.createElement('textarea');
    ta.className = 'sk-editor-fallback';
    ta.spellcheck = false;
    ta.value = value;
    ta.style.height = heightPx + 'px';
    ta.setAttribute('aria-label', 'Source Code Editor');
    ta.addEventListener('input', function () {
      if (onChange) onChange(ta.value);
    });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key === 'Tab') {
        ev.preventDefault();
        var start = ta.selectionStart;
        var end = ta.selectionEnd;
        ta.value = ta.value.slice(0, start) + '  ' + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = start + 2;
        if (onChange) onChange(ta.value);
      }
    });
    containerEl.appendChild(ta);

    var instance = null;
    var controller = {
      getValue: function () {
        return instance ? instance.getValue() : ta.value;
      },
      setValue: function (next) {
        var s = String(next === null || next === undefined ? '' : next);
        if (instance) {
          if (instance.getValue() !== s) instance.setValue(s);
        } else {
          ta.value = s;
        }
      },
      setLanguage: function (nextLang) {
        language = mapLang(nextLang);
        if (instance && global.monaco && global.monaco.editor) {
          global.monaco.editor.setModelLanguage(instance.getModel(), language);
        }
      },
      dispose: function () {
        if (instance) {
          instance.dispose();
          instance = null;
        }
      },
    };

    loadMonaco()
      .then(function (monaco) {
        if (!document.body.contains(containerEl)) return;
        var currentVal = controller.getValue();
        containerEl.innerHTML = '';
        instance = monaco.editor.create(containerEl, {
          value: currentVal,
          language: language,
          theme: 'vs-dark',
          minimap: { enabled: false },
          fontSize: 14,
          automaticLayout: true,
          scrollBeyondLastLine: false,
          padding: { top: 12 },
        });
        instance.onDidChangeModelContent(function () {
          if (onChange) onChange(instance.getValue());
        });
      })
      .catch(function () {
        // Offline / restricted CDN keeps the clean dark code textarea active seamlessly
      });

    return controller;
  }

  global.SKMonaco = { mountEditor: mountEditor };
})(window);
