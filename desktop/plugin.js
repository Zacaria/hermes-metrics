import * as sdk from '@hermes/plugin-sdk';
import * as React from 'react';
const {createElement: h, useState, useEffect, useRef} = React;
const {host, ROUTES_AREA, SIDEBAR_NAV_AREA} = sdk;
let rest, pluginContext;
const SDK = {React, fetchJSON: (url, options) => rest(url.slice('/api/plugins/hermes-metrics'.length), options ? {method: options.method, body: typeof options.body === 'string' ? JSON.parse(options.body) : options.body} : {})};
  const API = '/api/plugins/hermes-metrics/';
  // motion/mini 12.43.0, MIT — https://github.com/motiondivision/motion
  // biome-ignore-start lint/suspicious/noAssignInExpressions lint/suspicious/noDoubleEquals lint/suspicious/noThenProperty lint/suspicious/useIterableCallbackReturn: Vendored minified motion/mini.
  var MotionMini = (() => {
    var M = Object.defineProperty;
    var oe = Object.getOwnPropertyDescriptor;
    var re = Object.getOwnPropertyNames;
    var ie = Object.prototype.hasOwnProperty;
    var ne = (t, e) => {
        for (var o in e) M(t, o, { get: e[o], enumerable: !0 });
      },
      ae = (t, e, o, r) => {
        if ((e && typeof e == 'object') || typeof e == 'function')
          for (const i of re(e))
            !ie.call(t, i) &&
              i !== o &&
              M(t, i, { get: () => e[i], enumerable: !(r = oe(e, i)) || r.enumerable });
        return t;
      };
    var se = (t) => ae(M({}, '__esModule', { value: !0 }), t);
    var le = {};
    ne(le, { animate: () => L });
    var h = () => {};
    function B(t) {
      let e;
      return () => {
        e === void 0 && (e = t());
        return e;
      };
    }
    var D = (t) => t;
    var d = (t) => t * 1e3,
      g = (t) => t / 1e3;
    var P = (t) => Array.isArray(t) && typeof t[0] == 'number';
    var z = (t, e, o = 10) => {
      let r = '',
        i = Math.max(Math.round(e / o), 2);
      for (let m = 0; m < i; m++) r += Math.round(t(m / (i - 1)) * 1e4) / 1e4 + ', ';
      return `linear(${r.substring(0, r.length - 2)})`;
    };
    var me = (t) => t !== null;
    function j(t, { repeat: e, repeatType: o = 'loop' }, r, i = 1) {
      const m = t.filter(me),
        c = i < 0 || (e && o !== 'loop' && e % 2 === 1) ? 0 : m.length - 1;
      return !c || r === void 0 ? m[c] : r;
    }
    var V = class {
      constructor() {
        this.updateFinished();
      }
      get finished() {
        return this._finished;
      }
      updateFinished() {
        this._finished = new Promise((e) => {
          this.resolve = e;
        });
      }
      notifyFinished() {
        this.resolve();
      }
      then(e, o) {
        return this.finished.then(e, o);
      }
    };
    function w(t) {
      for (let e = 1; e < t.length; e++) t[e] ?? (t[e] = t[e - 1]);
    }
    var S = (t) => t.startsWith('--');
    function q(t, e, o) {
      S(e) ? t.style.setProperty(e, o) : (t.style[e] = o);
    }
    var H = {};
    function A(t, e) {
      const o = B(t);
      return () => H[e] ?? o();
    }
    var $ = A(() => window.ScrollTimeline !== void 0, 'scrollTimeline');
    var E = A(() => {
      try {
        document.createElement('div').animate({ opacity: 0 }, { easing: 'linear(0, 1)' });
      } catch {
        return !1;
      }
      return !0;
    }, 'linearEasing');
    var x = ([t, e, o, r]) => `cubic-bezier(${t}, ${e}, ${o}, ${r})`;
    var C = {
      linear: 'linear',
      ease: 'ease',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
      circIn: x([0, 0.65, 0.55, 1]),
      circOut: x([0.55, 0, 1, 0.45]),
      backIn: x([0.31, 0.01, 0.66, -0.59]),
      backOut: x([0.33, 1.53, 0.69, 0.99]),
    };
    function F(t, e) {
      if (t)
        return typeof t == 'function'
          ? E()
            ? z(t, e)
            : 'ease-out'
          : P(t)
            ? x(t)
            : Array.isArray(t)
              ? t.map((o) => F(o, e) || C.easeOut)
              : C[t];
    }
    function _(
      t,
      e,
      o,
      {
        delay: r = 0,
        duration: i = 300,
        repeat: m = 0,
        repeatType: u = 'loop',
        ease: c = 'easeOut',
        times: s,
      } = {},
      n = void 0,
    ) {
      const a = { [e]: o };
      s && (a.offset = s);
      const l = F(c, i);
      Array.isArray(l) && (a.easing = l);
      const p = {
        delay: r,
        duration: i,
        easing: Array.isArray(l) ? 'linear' : l,
        fill: 'both',
        iterations: m + 1,
        direction: u === 'reverse' ? 'alternate' : 'normal',
      };
      n && (p.pseudoElement = n);
      return t.animate(a, p);
    }
    function U(t) {
      return typeof t == 'function' && 'applyToOptions' in t;
    }
    function Z({ type: t, ...e }) {
      if (U(t) && E()) return t.applyToOptions(e);
      e.duration ?? (e.duration = 300);
      e.ease ?? (e.ease = 'easeOut');
      return e;
    }
    var y = class extends V {
      constructor(e) {
        super();
        this.finishedTime = null;
        this.isStopped = !1;
        this.manualStartTime = null;
        if (!e) return;
        const {
          element: o,
          name: r,
          keyframes: i,
          pseudoElement: m,
          allowFlatten: u = !1,
          finalKeyframe: c,
          onComplete: s,
        } = e;
        this.isPseudoElement = !!m;
        this.allowFlatten = u;
        this.options = e;
        h(
          typeof e.type != 'string',
          `Mini animate() doesn't support "type" as a string.`,
          'mini-spring',
        );
        const n = Z(e);
        this.animation = _(o, r, i, n, m);
        n.autoplay === !1 && this.animation.pause();
        this.animation.onfinish = () => {
          this.finishedTime = this.time;
          if (!m) {
            const a = j(i, this.options, c, this.speed);
            if (this.updateMotionValue) this.updateMotionValue(a);
            q(o, r, a);
            this.animation.cancel();
          }
          s?.();
          this.notifyFinished();
        };
      }
      play() {
        if (this.isStopped) return;
        this.manualStartTime = null;
        this.animation.play();
        this.state === 'finished' && this.updateFinished();
      }
      pause() {
        this.animation.pause();
      }
      complete() {
        this.animation.finish?.();
      }
      cancel() {
        try {
          this.animation.cancel();
        } catch {}
      }
      stop() {
        if (this.isStopped) return;
        this.isStopped = !0;
        const { state: e } = this;
        if (e === 'idle' || e === 'finished') return;
        this.updateMotionValue ? this.updateMotionValue() : this.commitStyles();
        this.isPseudoElement || this.cancel();
      }
      commitStyles() {
        const e = this.options?.element;
        !this.isPseudoElement && e?.isConnected && this.animation.commitStyles?.();
      }
      get duration() {
        const e = this.animation.effect?.getComputedTiming?.().duration || 0;
        return g(Number(e));
      }
      get iterationDuration() {
        const { delay: e = 0 } = this.options || {};
        return this.duration + g(e);
      }
      get time() {
        return g(Number(this.animation.currentTime) || 0);
      }
      set time(e) {
        const o = this.finishedTime !== null;
        this.manualStartTime = null;
        this.finishedTime = null;
        this.animation.currentTime = d(e);
        o && this.animation.pause();
      }
      get speed() {
        return this.animation.playbackRate;
      }
      set speed(e) {
        e < 0 && (this.finishedTime = null);
        this.animation.playbackRate = e;
      }
      get state() {
        return this.finishedTime !== null ? 'finished' : this.animation.playState;
      }
      get startTime() {
        return this.manualStartTime ?? Number(this.animation.startTime);
      }
      set startTime(e) {
        this.manualStartTime = this.animation.startTime = e;
      }
      attachTimeline({ timeline: e, rangeStart: o, rangeEnd: r, observe: i }) {
        this.allowFlatten && this.animation.effect?.updateTiming({ easing: 'linear' });
        this.animation.onfinish = null;
        if (e && $()) {
          this.animation.timeline = e;
          o && (this.animation.rangeStart = o);
          r && (this.animation.rangeEnd = r);
          return D;
        }
        return i(this);
      }
    };
    var b = class {
      constructor(e) {
        this.stop = () => this.runAll('stop');
        this.animations = e.filter(Boolean);
      }
      get finished() {
        return Promise.all(this.animations.map((e) => e.finished));
      }
      getAll(e) {
        return this.animations[0][e];
      }
      setAll(e, o) {
        for (let r = 0; r < this.animations.length; r++) this.animations[r][e] = o;
      }
      attachTimeline(e) {
        const o = this.animations.map((r) => r.attachTimeline(e));
        return () => {
          o.forEach((r, i) => {
            if (r) r();
            this.animations[i].stop();
          });
        };
      }
      get time() {
        return this.getAll('time');
      }
      set time(e) {
        this.setAll('time', e);
      }
      get speed() {
        return this.getAll('speed');
      }
      set speed(e) {
        this.setAll('speed', e);
      }
      get state() {
        return this.getAll('state');
      }
      get startTime() {
        return this.getAll('startTime');
      }
      get duration() {
        return J(this.animations, 'duration');
      }
      get iterationDuration() {
        return J(this.animations, 'iterationDuration');
      }
      runAll(e) {
        this.animations.forEach((o) => o[e]());
      }
      play() {
        this.runAll('play');
      }
      pause() {
        this.runAll('pause');
      }
      cancel() {
        this.runAll('cancel');
      }
      complete() {
        this.runAll('complete');
      }
    };
    function J(t, e) {
      let o = 0;
      for (let r = 0; r < t.length; r++) {
        const i = t[r][e];
        i !== null && i > o && (o = i);
      }
      return o;
    }
    var T = class extends b {
      then(e) {
        return this.finished.finally(e).then(() => {});
      }
    };
    var X = new WeakMap(),
      I = (t, e = '') => `${t}:${e}`;
    function R(t) {
      let e = X.get(t);
      if (!e) {
        e = new Map();
        X.set(t, e);
      }
      return e;
    }
    function Y(t, e) {
      if (t?.inherit && e) {
        const { inherit: o, ...r } = t;
        return { ...e, ...r };
      }
      return t;
    }
    function k(t, e) {
      const o = t?.[e] ?? t?.default ?? t;
      return o !== t ? Y(o, t) : o;
    }
    var Q = [
      'borderTopLeftRadius',
      'borderTopRightRadius',
      'borderBottomRightRadius',
      'borderBottomLeftRadius',
    ];
    var ee = new Set([
      'borderWidth',
      'borderTopWidth',
      'borderRightWidth',
      'borderBottomWidth',
      'borderLeftWidth',
      'borderRadius',
      ...Q,
      'width',
      'maxWidth',
      'height',
      'maxHeight',
      'top',
      'right',
      'bottom',
      'left',
      'inset',
      'insetBlock',
      'insetBlockStart',
      'insetBlockEnd',
      'insetInline',
      'insetInlineStart',
      'insetInlineEnd',
      'padding',
      'paddingTop',
      'paddingRight',
      'paddingBottom',
      'paddingLeft',
      'paddingBlock',
      'paddingBlockStart',
      'paddingBlockEnd',
      'paddingInline',
      'paddingInlineStart',
      'paddingInlineEnd',
      'margin',
      'marginTop',
      'marginRight',
      'marginBottom',
      'marginLeft',
      'marginBlock',
      'marginBlockStart',
      'marginBlockEnd',
      'marginInline',
      'marginInlineStart',
      'marginInlineEnd',
      'fontSize',
      'backgroundPositionX',
      'backgroundPositionY',
    ]);
    function O(t, e) {
      for (let o = 0; o < t.length; o++)
        typeof t[o] == 'number' && ee.has(e) && (t[o] = t[o] + 'px');
    }
    function N(t, e, o) {
      if (t == null) return [];
      if (t instanceof EventTarget) return [t];
      if (typeof t == 'string') {
        let r = document;
        e && (r = e.current);
        const i = o?.[t] ?? r.querySelectorAll(t);
        return i ? Array.from(i) : [];
      }
      return Array.from(t).filter((r) => r != null);
    }
    function v(t, e) {
      const o = window.getComputedStyle(t);
      return S(e) ? o.getPropertyValue(e) : o[e];
    }
    function te(t, e, o, r) {
      if (t == null) return [];
      const i = N(t, r),
        m = i.length;
      h(!!m, 'No valid elements provided.', 'no-valid-elements');
      const u = [];
      for (let s = 0; s < m; s++) {
        const n = i[s],
          a = { ...o };
        typeof a.delay == 'function' && (a.delay = a.delay(s, m));
        for (const l in e) {
          let p = e[l];
          Array.isArray(p) || (p = [p]);
          const f = { ...k(a, l) };
          f.duration && (f.duration = d(f.duration));
          f.delay && (f.delay = d(f.delay));
          const W = R(n),
            G = I(l, f.pseudoElement || ''),
            K = W.get(G);
          if (K) K.stop();
          u.push({
            map: W,
            key: G,
            unresolvedKeyframes: p,
            options: { ...f, element: n, name: l, allowFlatten: !a.type && !a.ease },
          });
        }
      }
      for (let s = 0; s < u.length; s++) {
        const { unresolvedKeyframes: n, options: a } = u[s],
          { element: l, name: p, pseudoElement: f } = a;
        !f && n[0] === null && (n[0] = v(l, p));
        w(n);
        O(n, p);
        !f && n.length < 2 && n.unshift(v(l, p));
        a.keyframes = n;
      }
      const c = [];
      for (let s = 0; s < u.length; s++) {
        const { map: n, key: a, options: l } = u[s],
          p = new y(l);
        n.set(a, p);
        p.finished.finally(() => n.delete(a));
        c.push(p);
      }
      return c;
    }
    var pe = (t) => {
        function e(o, r, i) {
          return new T(te(o, r, i, t));
        }
        return e;
      },
      L = pe();
    return se(le);
  })();
  // biome-ignore-end lint/suspicious/noAssignInExpressions lint/suspicious/noDoubleEquals lint/suspicious/noThenProperty lint/suspicious/useIterableCallbackReturn: Vendored minified motion/mini.
  const VERSION = '0.16.1';
  // A task with no recorded end stopped after its active time; only a task still running reaches the window end.
  const unitEnd = (u, b) =>
    u.ended_at != null ? u.ended_at : u.running ? b : u.started_at + (u.active_s || 0);
  const desktop = true;
  const hasSession = desktop && typeof host?.openSession === 'function';
  const tabs = [
    ['costs', 'Costs'],
    ['quotas', 'Quotas'],
    ['context', 'Context'],
    ['models', 'Models'],
    ['leads', 'Savings'],
    ['tasks', 'Tasks'],
  ];
  const locales = {
    en: {
      locale: 'en-US',
      refresh: 'Refresh',
      costs: 'Costs',
      quotas: 'Quotas',
      context: 'Context',
      models: 'Models',
      leads: 'Savings',
      tasks: 'Tasks',
      recordedCallsUnavailable: 'Recorded calls unavailable',
      questionCosts: 'Where does the money go?',
      questionQuotas: 'What is using up my quotas?',
      questionContext: 'What does a new conversation cost?',
      questionModels: 'Which model does which kind of task?',
      questionLeads: 'What should change first?',
      questionTasks: 'What did each task cost?',
    },
    fr: {
      locale: 'fr-FR',
      refresh: 'Actualiser',
      costs: 'Coûts',
      quotas: 'Quotas',
      context: 'Contexte',
      models: 'Modèles',
      leads: 'Économies',
      tasks: 'Tâches',
      recordedCallsUnavailable: 'Appels enregistrés indisponibles',
      questionCosts: 'Où va l’argent ?',
      questionQuotas: 'Qu’est-ce qui utilise mes quotas ?',
      questionContext: 'Combien coûte une nouvelle conversation ?',
      questionModels: 'Quel modèle pour quel type de tâche ?',
      questionLeads: 'Que changer en premier ?',
      questionTasks: 'Combien a coûté chaque tâche ?',
    },
  };

  Object.assign(locales.en, {
    'not measured': 'not measured',
    'Calculating…': 'Calculating…',
    Retry: 'Retry',
    'No results for this selection.': 'No results for this selection.',
    'Sort by': 'Sort by',
    'Ascending ↑': 'Ascending ↑',
    'Descending ↓': 'Descending ↓',
    'What these tokens would cost at API rates': 'What these tokens would cost at API rates',
    Projects: 'Projects',
    'Project…': 'Project…',
    'Search a project': 'Search a project',
    Overview: 'Overview',
    'No project matches.': 'No project matches.',
    'No project yet.': 'No project yet.',
    'No activity in this period': 'No activity in this period',
    'Other folders': 'Other folders',
    Medium: 'Medium',
    Hard: 'Hard',
    'By model': 'By model',
    'By project': 'By project',
    Calendar: 'Calendar',
    Hours: 'Hours',
    'Choose a view': 'Choose a view',
    'No usage in this selection.': 'No usage in this selection.',
    'change not measured': 'change not measured',
    'API-equivalent cost': 'API-equivalent cost',
    'Cost per million tokens': 'Cost per million tokens',
    'Cache reuse': 'Cache reuse',
    'Usage by model': 'Usage by model',
    Cost: 'Cost',
    Model: 'Model',
    Billing: 'Billing',
    'Cost per million': 'Cost per million',
    Trend: 'Trend',
    'Cache writes, % of cost': 'Cache writes, % of cost',
    Calls: 'Calls',
    'Cached tokens': 'Cached tokens',
    'Cost per million over time': 'Cost per million over time',
    Project: 'Project',
    Share: 'Share',
    Metric: 'Metric',
    Included: 'Included',
    Billed: 'Billed',
    Unknown: 'Unknown',
    'Usage curve': 'Usage curve',
    'Drag across the chart to zoom into a period.': 'Drag across the chart to zoom into a period.',
    'Usage curve by model': 'Usage curve by model',
    Mon: 'Mon',
    Wed: 'Wed',
    Fri: 'Fri',
    'Usage calendar': 'Usage calendar',
    'Year total: ': 'Year total: ',
    ' · Busiest day: ': ' · Busiest day: ',
    Less: 'Less',
    More: 'More',
    'Outlined: selected period': 'Outlined: selected period',
    'Clear filters': 'Clear filters',
    'No usage matches these filters.': 'No usage matches these filters.',
    'Restart Hermes to finish updating this page.': 'Restart Hermes to finish updating this page.',
    'Project: ': 'Project: ',
    'All projects': 'All projects',
    Period: 'Period',
    Views: 'Views',
    'Updated at ': 'Updated at ',
    'Could not load the task data: ': 'Could not load the task data: ',
    'Range: ': 'Range: ',
    '← Back': '← Back',
    'Forward →': 'Forward →',
    'Loading figures...': 'Loading figures...',
    'Could not load the cost data: ': 'Could not load the cost data: ',
    'How it is calculated': 'How it is calculated',
    'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.':
      'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.',
    'Counted profiles: ': 'Counted profiles: ',
    '. Add others in the plugin setting ': '. Add others in the plugin setting ',
    'No figures for this period yet.': 'No figures for this period yet.',
    'Reading the quotas…': 'Reading the quotas…',
    'This can take a minute.': 'This can take a minute.',
    'Figures appear as soon as it is done.': 'Figures appear as soon as it is done.',
    '24 hours': '24 hours',
    '{0} days': '{0} days',
    'Show {0} more': 'Show {0} more',
    'Show all {0} projects': 'Show all {0} projects',
    'Show the last {0} days': 'Show the last {0} days',
    'No usage recorded in the last {0}.': 'No usage recorded in the last {0}.',
    'API-equivalent cost: {0} for {1} tokens in this selection.':
      'API-equivalent cost: {0} for {1} tokens in this selection.',
    'Other (': 'Other (',
  });
  Object.assign(locales.fr, {
    'not measured': 'non mesuré',
    'Calculating…': 'Calcul en cours…',
    Retry: 'Réessayer',
    'No results for this selection.': 'Aucun résultat pour cette sélection.',
    'Sort by': 'Trier par',
    'Ascending ↑': 'Croissant ↑',
    'Descending ↓': 'Décroissant ↓',
    'What these tokens would cost at API rates': 'Coût de ces tokens aux tarifs API',
    Projects: 'Projets',
    'Project…': 'Projet…',
    'Search a project': 'Rechercher un projet',
    Overview: 'Vue d’ensemble',
    'No project matches.': 'Aucun projet correspondant.',
    'No project yet.': 'Aucun projet pour le moment.',
    'No activity in this period': 'Aucune activité sur cette période',
    'Other folders': 'Autres dossiers',
    Medium: 'Moyen',
    Hard: 'Difficile',
    'By model': 'Par modèle',
    'By project': 'Par projet',
    Calendar: 'Calendrier',
    Hours: 'Heures',
    'Choose a view': 'Choisir une vue',
    'No usage in this selection.': 'Aucune utilisation dans cette sélection.',
    'change not measured': 'variation non mesurée',
    'API-equivalent cost': 'Coût équivalent API',
    'Cost per million tokens': 'Coût par million de tokens',
    'Cache reuse': 'Réutilisation du cache',
    'Usage by model': 'Utilisation par modèle',
    Cost: 'Coût',
    Model: 'Modèle',
    Billing: 'Facturation',
    'Cost per million': 'Coût par million',
    Trend: 'Tendance',
    'Cache writes, % of cost': 'Écritures en cache, % du coût',
    Calls: 'Appels',
    'Cached tokens': 'Tokens en cache',
    'Cost per million over time': 'Coût par million au fil du temps',
    Project: 'Projet',
    Share: 'Part',
    Metric: 'Mesure',
    Included: 'Inclus',
    Billed: 'Facturé',
    Unknown: 'Inconnu',
    'Usage curve': 'Courbe d’utilisation',
    'Drag across the chart to zoom into a period.':
      'Faites glisser sur le graphique pour zoomer sur une période.',
    'Usage curve by model': 'Courbe d’utilisation par modèle',
    Mon: 'Lun',
    Wed: 'Mer',
    Fri: 'Ven',
    'Usage calendar': 'Calendrier d’utilisation',
    'Year total: ': 'Total annuel : ',
    ' · Busiest day: ': ' · Jour le plus chargé : ',
    Less: 'Moins',
    More: 'Plus',
    'Outlined: selected period': 'Contour : période sélectionnée',
    'Clear filters': 'Effacer les filtres',
    'No usage matches these filters.': 'Aucune utilisation ne correspond à ces filtres.',
    'Restart Hermes to finish updating this page.':
      'Redémarrez Hermes pour terminer la mise à jour de cette page.',
    'Project: ': 'Projet : ',
    'All projects': 'Tous les projets',
    Period: 'Période',
    Views: 'Vues',
    'Updated at ': 'Mis à jour à ',
    'Could not load the task data: ': 'Impossible de charger les données des tâches : ',
    'Range: ': 'Période : ',
    '← Back': '← Retour',
    'Forward →': 'Suivant →',
    'Loading figures...': 'Chargement des chiffres…',
    'Could not load the cost data: ': 'Impossible de charger les données de coût : ',
    'How it is calculated': 'Comment les chiffres sont calculés',
    'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.':
      'Les coûts correspondent au prix de ces tokens aux tarifs API ; les abonnements ne sont pas facturés par token. Les tokens comprennent les entrées, les sorties, les lectures et les écritures en cache.',
    'Counted profiles: ': 'Profils comptabilisés : ',
    '. Add others in the plugin setting ': '. Ajoutez-en d’autres dans le réglage du plugin ',
    'No figures for this period yet.': 'Pas encore de chiffres pour cette période.',
    'Reading the quotas…': 'Lecture des quotas…',
    'This can take a minute.': 'Cela peut prendre une minute.',
    'Figures appear as soon as it is done.': 'Les chiffres apparaîtront dès la fin du calcul.',
    '24 hours': '24 heures',
    '{0} days': '{0} jours',
    'Show {0} more': 'Afficher {0} de plus',
    'Show all {0} projects': 'Afficher les {0} projets',
    'Show the last {0} days': 'Afficher les {0} derniers jours',
    'No usage recorded in the last {0}.': 'Aucune utilisation enregistrée sur les {0} dernières.',
    'API-equivalent cost: {0} for {1} tokens in this selection.':
      'Coût équivalent API : {0} pour {1} tokens dans cette sélection.',
    'Other (': 'Autres (',
  });
  Object.assign(locales.en, {
    'Cost data unavailable: ': 'Cost data unavailable: ',
    'Loading cost data…': 'Loading cost data…',
  });
  Object.assign(locales.fr, {
    'Cost data unavailable: ': 'Données de coût indisponibles : ',
    'Loading cost data…': 'Chargement des données de coût…',
  });
  Object.assign(locales.en, { B: 'B', K: 'K', d: 'd' });
  Object.assign(locales.fr, { B: 'Md', K: 'k', d: 'j' });
  Object.assign(locales.en, {
    'Export CSV': 'Export CSV',
    List: 'List',
    'With sub-agents': 'With sub-agents',
    Timeline: 'Timeline',
    'Duration and cost': 'Duration and cost',
    'Started tasks': 'Started tasks',
    'By profile': 'By profile',
    Level: 'Level',
    Tasks: 'Tasks',
    'Share of spend': 'Share of spend',
    Task: 'Task',
    Type: 'Type',
    Tools: 'Tools',
    Duration: 'Duration',
    Started: 'Started',
    Profile: 'Profile',
    'Median duration': 'Median duration',
    All: 'All',
    Search: 'Search',
    'No task matches these filters.': 'No task matches these filters.',
    'Room to spare': 'Room to spare',
    'At risk': 'At risk',
    Exhausted: 'Exhausted',
    'Not measured': 'Not measured',
    'View only': 'View only',
    'Reading too old.': 'Reading too old.',
    'Sign-in needed to read it.': 'Sign-in needed to read it.',
    'Reading unavailable.': 'Reading unavailable.',
    'Linear trend': 'Linear trend',
    'Recent pace': 'Recent pace',
    'Usual habits': 'Usual habits',
    'Cards already engaged': 'Cards already engaged',
    Conversations: 'Conversations',
    'Notification wake-ups': 'Notification wake-ups',
    'Card work': 'Card work',
    'Sub-agents': 'Sub-agents',
    'Auxiliary calls': 'Auxiliary calls',
    'Scheduled runs': 'Scheduled runs',
    'Not classified': 'Not classified',
    'Input (uncached)': 'Input (uncached)',
    'Cache read': 'Cache read',
    'Cache write': 'Cache write',
    Output: 'Output',
    'Hide details': 'Hide details',
    Details: 'Details',
    Save: 'Save',
    'Saving…': 'Saving…',
    'Saved.': 'Saved.',
    Undo: 'Undo',
    Source: 'Source',
    'What used it in this period': 'What used it in this period',
    'No reading yet.': 'No reading yet.',
    'No subscription in the reading.': 'No subscription in the reading.',
    'No calls recorded in this period.': 'No calls recorded in this period.',
    'Used as forecast': 'Used as forecast',
    'No forecast: it cannot be measured yet.': 'No forecast: it cannot be measured yet.',
    'The forecast is the linear trend: no other measured estimate is higher.':
      'The forecast is the linear trend: no other measured estimate is higher.',
    'The reserve could not be saved. Try again.': 'The reserve could not be saved. Try again.',
    'Reserve kept free in each window (%)': 'Reserve kept free in each window (%)',
    'The token breakdown is unavailable.': 'The token breakdown is unavailable.',
    'Calculating the token breakdown…': 'Calculating the token breakdown…',
    'Hermes does not use it: never counted as spare.':
      'Hermes does not use it: never counted as spare.',
    'Hermes records no calls for this subscription.':
      'Hermes records no calls for this subscription.',
    'Quotas are account-wide: the project filter does not apply. The period only changes the token breakdown.':
      'Quotas are account-wide: the project filter does not apply. The period only changes the token breakdown.',
    'In each bar: filled is used, the line is the forecast at renewal, hatching is the reserve.':
      'In each bar: filled is used, the line is the forecast at renewal, hatching is the reserve.',
    'Scheduled job': 'Scheduled job',
    'One-shot': 'One-shot',
    Card: 'Card',
    Chat: 'Chat',
    'Sub-agent': 'Sub-agent',
    'Skill catalog': 'Skill catalog',
    'Memory and user profile': 'Memory and user profile',
    'Hermes instructions': 'Hermes instructions',
    'Hermes and plugin tools': 'Hermes and plugin tools',
    'First request': 'First request',
    'Added to the first request': 'Added to the first request',
    'Start size': 'Start size',
    'Last 24 h vs previous 7 days': 'Last 24 h vs previous 7 days',
    'Re-read from cache': 'Re-read from cache',
    Compactions: 'Compactions',
    Day: 'Day',
    Conversation: 'Conversation',
    'Card ID': 'Card ID',
    'No conversation start recorded in this period.':
      'No conversation start recorded in this period.',
    'All projects: the project filter does not apply here.':
      'All projects: the project filter does not apply here.',
    'Type of conversation': 'Type of conversation',
    'By day': 'By day',
    'Which cards and conversations': 'Which cards and conversations',
    'By card': 'By card',
    'By conversation': 'By conversation',
    'What fills the start of a conversation': 'What fills the start of a conversation',
    'Not attributed': 'Not attributed',
    'Total measured': 'Total measured',
    'Copy path': 'Copy path',
    'Open skills': 'Open skills',
    'Open server': 'Open server',
    'Open toolsets': 'Open toolsets',
    'Open plugins': 'Open plugins',
    'What it costs': 'What it costs',
    'What to change': 'What to change',
    'What you save': 'What you save',
    'Not estimated yet': 'Not estimated yet',
    'Worth checking': 'Worth checking',
    'Still looking for savings.': 'Still looking for savings.',
    'No estimated savings found for this period.': 'No estimated savings found for this period.',
    'Dollars are API prices: on a subscription you save quota, not money.':
      'Dollars are API prices: on a subscription you save quota, not money.',
    'Fix me': 'Fix me',
    'Review the card before sending': 'Review the card before sending',
    Title: 'Title',
    'Assigned to': 'Assigned to',
    Board: 'Board',
    'Text of the card': 'Text of the card',
    'Preparing the card…': 'Preparing the card…',
    Cancel: 'Cancel',
    'Try again': 'Try again',
    'Sending…': 'Sending…',
    Send: 'Send',
    Queued: 'Queued',
    'In progress': 'In progress',
    'Waiting for you': 'Waiting for you',
    Done: 'Done',
    Copied: 'Copied',
    Failed: 'Failed',
    'Open session': 'Open session',
    'Could not open the session': 'Could not open the session',
    'Task timeline': 'Task timeline',
    'Search tasks': 'Search tasks',
    Sort: 'Sort',
    Newest: 'Newest',
    Longest: 'Longest',
    'Chat requests': 'Chat requests',
    Cards: 'Cards',
    'Untitled task': 'Untitled task',
    'Started tasks by level': 'Started tasks by level',
    'Cost with sub-agents': 'Cost with sub-agents',
    'No session with sub-agents matches these filters.':
      'No session with sub-agents matches these filters.',
    'See exact values': 'See exact values',
    Session: 'Session',
    'Own cost': 'Own cost',
    'Sub-agents (number)': 'Sub-agents (number)',
    Total: 'Total',
    'Restart Hermes to finish updating this view.': 'Restart Hermes to finish updating this view.',
  });
  Object.assign(locales.fr, {
    'Export CSV': 'Exporter en CSV',
    List: 'Liste',
    'With sub-agents': 'Avec des sous-agents',
    Timeline: 'Chronologie',
    'Duration and cost': 'Durée et coût',
    'Started tasks': 'Tâches commencées',
    'By profile': 'Par profil',
    Level: 'Niveau',
    Tasks: 'Tâches',
    'Share of spend': 'Part des dépenses',
    Task: 'Tâche',
    Type: 'Type',
    Tools: 'Outils',
    Duration: 'Durée',
    Started: 'Début',
    Profile: 'Profil',
    'Median duration': 'Durée médiane',
    All: 'Tous',
    Search: 'Rechercher',
    'No task matches these filters.': 'Aucune tâche ne correspond à ces filtres.',
    'Room to spare': 'Marge disponible',
    'At risk': 'À risque',
    Exhausted: 'Épuisé',
    'Not measured': 'Non mesuré',
    'View only': 'Lecture seule',
    'Reading too old.': 'Relevé trop ancien.',
    'Sign-in needed to read it.': 'Connexion nécessaire pour le relevé.',
    'Reading unavailable.': 'Relevé indisponible.',
    'Linear trend': 'Tendance linéaire',
    'Recent pace': 'Rythme récent',
    'Usual habits': 'Habitudes',
    'Cards already engaged': 'Cartes déjà engagées',
    Conversations: 'Conversations',
    'Notification wake-ups': 'Réveils par notification',
    'Card work': 'Travail sur les cartes',
    'Sub-agents': 'Sous-agents',
    'Auxiliary calls': 'Appels auxiliaires',
    'Scheduled runs': 'Exécutions planifiées',
    'Not classified': 'Non classé',
    'Input (uncached)': 'Entrée (hors cache)',
    'Cache read': 'Lecture du cache',
    'Cache write': 'Écriture du cache',
    Output: 'Sortie',
    'Hide details': 'Masquer les détails',
    Details: 'Détails',
    Save: 'Enregistrer',
    'Saving…': 'Enregistrement…',
    'Saved.': 'Enregistré.',
    Undo: 'Annuler',
    Source: 'Source',
    'What used it in this period': 'Utilisation sur cette période',
    'No reading yet.': 'Aucun relevé pour le moment.',
    'No subscription in the reading.': 'Aucun abonnement dans le relevé.',
    'No calls recorded in this period.': 'Aucun appel enregistré sur cette période.',
    'Used as forecast': 'Utilisé comme prévision',
    'No forecast: it cannot be measured yet.':
      'Aucune prévision : elle ne peut pas encore être calculée.',
    'The forecast is the linear trend: no other measured estimate is higher.':
      'La prévision suit la tendance linéaire : aucune autre estimation mesurée n’est supérieure.',
    'The reserve could not be saved. Try again.': 'Impossible d’enregistrer la réserve. Réessayez.',
    'Reserve kept free in each window (%)': 'Réserve maintenue libre dans chaque fenêtre (%)',
    'The token breakdown is unavailable.': 'La répartition des tokens est indisponible.',
    'Calculating the token breakdown…': 'Calcul de la répartition des tokens…',
    'Hermes does not use it: never counted as spare.':
      'Hermes ne l’utilise pas : jamais compté comme marge disponible.',
    'Hermes records no calls for this subscription.':
      'Hermes n’enregistre aucun appel pour cet abonnement.',
    'Quotas are account-wide: the project filter does not apply. The period only changes the token breakdown.':
      'Les quotas concernent tout le compte : le filtre de projet ne s’applique pas. La période modifie uniquement la répartition des tokens.',
    'In each bar: filled is used, the line is the forecast at renewal, hatching is the reserve.':
      'Dans chaque barre : la partie pleine est utilisée, le trait est la prévision au renouvellement et les hachures représentent la réserve.',
    'Scheduled job': 'Tâche planifiée',
    'One-shot': 'Exécution unique',
    Card: 'Carte',
    Chat: 'Conversation',
    'Sub-agent': 'Sous-agent',
    'Skill catalog': 'Catalogue des compétences',
    'Memory and user profile': 'Mémoire et profil utilisateur',
    'Hermes instructions': 'Instructions Hermes',
    'Hermes and plugin tools': 'Outils Hermes et plugins',
    'First request': 'Première requête',
    'Added to the first request': 'Ajouté à la première requête',
    'Start size': 'Taille initiale',
    'Last 24 h vs previous 7 days': 'Dernières 24 h comparées aux 7 jours précédents',
    'Re-read from cache': 'Relu depuis le cache',
    Compactions: 'Compactions',
    Day: 'Jour',
    Conversation: 'Conversation',
    'Card ID': 'Identifiant de carte',
    'No conversation start recorded in this period.':
      'Aucun début de conversation enregistré sur cette période.',
    'All projects: the project filter does not apply here.':
      'Tous les projets : le filtre de projet ne s’applique pas ici.',
    'Type of conversation': 'Type de conversation',
    'By day': 'Par jour',
    'Which cards and conversations': 'Quelles cartes et conversations',
    'By card': 'Par carte',
    'By conversation': 'Par conversation',
    'What fills the start of a conversation': 'Ce qui remplit le début d’une conversation',
    'Not attributed': 'Non attribué',
    'Total measured': 'Total mesuré',
    'Copy path': 'Copier le chemin',
    'Open skills': 'Ouvrir les compétences',
    'Open server': 'Ouvrir le serveur',
    'Open toolsets': 'Ouvrir les ensembles d’outils',
    'Open plugins': 'Ouvrir les plugins',
    'What it costs': 'Ce que cela coûte',
    'What to change': 'Que changer',
    'What you save': 'Ce que vous économisez',
    'Not estimated yet': 'Pas encore estimé',
    'Worth checking': 'À examiner',
    'Still looking for savings.': 'Recherche d’économies en cours.',
    'No estimated savings found for this period.': 'Aucune économie estimée pour cette période.',
    'Dollars are API prices: on a subscription you save quota, not money.':
      'Les dollars correspondent aux tarifs API : avec un abonnement, vous économisez du quota, pas de l’argent.',
    'Fix me': 'Corriger',
    'Review the card before sending': 'Vérifier la carte avant l’envoi',
    Title: 'Titre',
    'Assigned to': 'Attribuée à',
    Board: 'Tableau',
    'Text of the card': 'Texte de la carte',
    'Preparing the card…': 'Préparation de la carte…',
    Cancel: 'Annuler',
    'Try again': 'Réessayer',
    'Sending…': 'Envoi…',
    Send: 'Envoyer',
    Queued: 'En attente',
    'In progress': 'En cours',
    'Waiting for you': 'En attente de votre réponse',
    Done: 'Terminée',
    Copied: 'Copié',
    Failed: 'Échec',
    'Open session': 'Ouvrir la session',
    'Could not open the session': 'Impossible d’ouvrir la session',
    'Task timeline': 'Chronologie des tâches',
    'Search tasks': 'Rechercher des tâches',
    Sort: 'Trier',
    Newest: 'Plus récentes',
    Longest: 'Plus longues',
    'Chat requests': 'Requêtes de conversation',
    Cards: 'Cartes',
    'Untitled task': 'Tâche sans titre',
    'Started tasks by level': 'Tâches commencées par niveau',
    'Cost with sub-agents': 'Coût avec les sous-agents',
    'No session with sub-agents matches these filters.':
      'Aucune session avec sous-agents ne correspond à ces filtres.',
    'See exact values': 'Voir les valeurs exactes',
    Session: 'Session',
    'Own cost': 'Coût propre',
    'Sub-agents (number)': 'Sous-agents (nombre)',
    Total: 'Total',
    'Restart Hermes to finish updating this view.':
      'Redémarrez Hermes pour terminer la mise à jour de cette vue.',
  });
  Object.assign(locales.en, {
    'plural:task': 'task',
    'plural:tasks': 'tasks',
    'plural:session': 'session',
    'plural:sessions': 'sessions',
    'plural:conversation': 'conversation',
    'plural:conversations': 'conversations',
    'plural:sub-agent': 'sub-agent',
    'plural:sub-agents': 'sub-agents',
    '{0}% used': '{0}% used',
    'forecast not measured': 'forecast not measured',
    '{0}% forecast at renewal': '{0}% forecast at renewal',
    '{0}% to spare': '{0}% to spare',
    'nothing to spare': 'nothing to spare',
    ' ({0}% short)': ' ({0}% short)',
    '100% used · nothing left until renewal': '100% used · nothing left until renewal',
    'Renews {0}': 'Renews {0}',
    'Renewal time not measured': 'Renewal time not measured',
  });
  Object.assign(locales.fr, {
    'plural:task': 'tâche',
    'plural:tasks': 'tâches',
    'plural:session': 'session',
    'plural:sessions': 'sessions',
    'plural:conversation': 'conversation',
    'plural:conversations': 'conversations',
    'plural:sub-agent': 'sous-agent',
    'plural:sub-agents': 'sous-agents',
    '{0}% used': '{0}% utilisé',
    'forecast not measured': 'prévision non mesurée',
    '{0}% forecast at renewal': '{0}% prévu au renouvellement',
    '{0}% to spare': '{0}% de marge',
    'nothing to spare': 'aucune marge',
    ' ({0}% short)': ' ({0}% manquants)',
    '100% used · nothing left until renewal': '100% utilisés · plus rien jusqu’au renouvellement',
    'Renews {0}': 'Renouvellement {0}',
    'Renewal time not measured': 'Date de renouvellement non mesurée',
  });
  Object.assign(locales.fr, {
    'plural:way': 'piste',
    'plural:ways': 'pistes',
    '24 hours': '24 heures',
    '{0} days': '{0} jours',
    '{0} to save about {1} in {2}.': '{0} pour économiser environ {1} sur {2}.',
    'in {0}, estimated': 'sur {0}, estimation',
    'See the tasks': 'Voir les tâches',
    'See the {0}': 'Voir les {0}',
    'Savings are estimates at API rates from the usage recorded in this period. Each button opens the matching tasks.':
      'Les économies sont estimées aux tarifs API à partir de l’utilisation enregistrée sur cette période. Chaque bouton ouvre les tâches correspondantes.',
    'Fix me prepares a Kanban card for {0}: you read it and choose the board before it is sent. The card looks for the cause, then asks you before changing a model, routing or a setting.':
      'Corriger prépare une carte Kanban pour {0} : vous la lisez et choisissez le tableau avant son envoi. La carte recherche la cause, puis vous demande votre accord avant de modifier un modèle, le routage ou un réglage.',
  });
  Object.assign(locales.en, { 'plural:way': 'way', 'plural:ways': 'ways' });
  Object.assign(locales.fr, {
    '{0} conversations, median start: {1} tokens in the last 24 h ({2}), {3} in the 7 days before ({4}).':
      'Conversations {0}, début médian : {1} tokens sur les dernières 24 h ({2}), {3} sur les 7 jours précédents ({4}).',
    ' Biggest increase: {0} (≈ +{1} tokens).': ' Plus forte hausse : {0} (≈ +{1} tokens).',
    ', whichever comes first.': ', selon le premier seuil atteint.',
    'No task matches these filters.': 'Aucune tâche ne correspond à ces filtres.',
  });
  Object.assign(locales.fr, {
    'The preview could not be loaded.': 'Impossible de charger l’aperçu.',
    'This finding is no longer in the list. Refresh the page.':
      'Cette piste ne figure plus dans la liste. Actualisez la page.',
    'This preview expired. Review the new one.': 'Cet aperçu a expiré. Vérifiez le nouvel aperçu.',
    'This board is no longer available. Choose another one.':
      'Ce tableau n’est plus disponible. Choisissez-en un autre.',
    'The card could not be created. Try again.': 'Impossible de créer la carte. Réessayez.',
    ' (current)': ' (actuel)',
    'Send puts this title and text on the board you choose, including the session details shown here (task titles, costs, IDs); the worker assigned to the card can read them.':
      'Envoyer place ce titre et ce texte sur le tableau choisi, y compris les détails de session affichés ici (titres des tâches, coûts, identifiants) ; l’agent chargé de la carte peut les lire.',
    'Copy card ID {0}': 'Copier l’identifiant de carte {0}',
  });
  Object.assign(locales.fr, {
    'Open session': 'Ouvrir la session',
    'Could not open the session': 'Impossible d’ouvrir la session',
    'Chat request': 'Conversation',
    'Chat requests': 'Conversations',
    Cards: 'Cartes',
    Week: 'Semaine',
    Month: 'Mois',
    'Week Fable': 'Semaine Fable',
    'Limited by {0}': 'Limité par {0}',
    '{0} model only': 'Modèle {0} uniquement',
    'Read {0}.': 'Relevé du {0}.',
    'Reading too old (read {0}): nothing is counted as spare.':
      'Relevé trop ancien (du {0}) : aucune marge disponible comptabilisée.',
    'All providers: what used tokens in the last {0}':
      'Tous les fournisseurs : utilisation des tokens sur {0}',
    'Last {0}, all projects.': 'Sur {0}, tous projets confondus.',
    '{0} is {1}{2}': '{0} : {1}{2}',
    'No subscription is measured right now.': 'Aucun abonnement mesuré actuellement.',
    'No measured subscription is at risk. Not measured: ':
      'Aucun abonnement mesuré n’est à risque. Non mesurés : ',
    'Every subscription Hermes uses has room to spare.':
      'Tous les abonnements utilisés par Hermes disposent d’une marge.',
    '{0}: estimated use at renewal': '{0} : utilisation estimée au renouvellement',
    'There is no linear trend yet: the forecast is {0}.':
      'Pas encore de tendance linéaire : la prévision utilise {0}.',
    '{0} agrees with the linear trend.': '{0} correspond à la tendance linéaire.',
    '{0} is {1} points above the linear trend: {2}':
      '{0} dépasse la tendance linéaire de {1} points : {2}',
    'use has been faster lately than over the whole window.':
      'l’utilisation récente a été plus rapide que sur toute la période.',
    'the hours left before renewal are usually busier than those elapsed.':
      'les heures restantes avant renouvellement sont habituellement plus chargées.',
    'the cards already engaged would use more than the trend so far.':
      'les cartes déjà engagées utiliseraient davantage que la tendance actuelle.',
    'Before the first answer, a new conversation {0}reads about {1} tokens.':
      'Avant la première réponse, une nouvelle conversation {0}lit environ {1} tokens.',
    'Before the first answer, a new conversation {0}reads from {1} to {2} tokens, depending on the profile.':
      'Avant la première réponse, une nouvelle conversation {0}lit entre {1} et {2} tokens selon le profil.',
    'of {0} ': 'de {0} ',
    'Starts are measured since {0}.': 'Les débuts sont mesurés depuis le {0}.',
    'What fills a new conversation of {0}': 'Ce qui remplit une nouvelle conversation de {0}',
    'start size not measured.': 'taille initiale non mesurée.',
    '{0} tokens at the start on average.': '{0} tokens en moyenne au début.',
    'Skill: {0}': 'Compétence : {0}',
    'Skill catalog': 'Catalogue des compétences',
    'Memory and user profile': 'Mémoire et profil utilisateur',
    'File: {0}': 'Fichier : {0}',
    'Hermes instructions': 'Instructions Hermes',
    'Hermes and plugin tools': 'Outils Hermes et extensions',
    'MCP server: {0}': 'Serveur MCP : {0}',
    'Plugin: {0}': 'Extension : {0}',
    'First request': 'Première requête',
    'Added to the first request': 'Ajouté à la première requête',
    'Not attributed': 'Non attribué',
    'Total measured': 'Total mesuré',
    'Copy path': 'Copier le chemin',
    'Copy path {0}': 'Copier le chemin {0}',
    'Estimates count about 4 characters per token. Models that cut text into more tokens (Claude) show a larger not-attributed part, which also holds what the provider adds.':
      'Les estimations comptent environ 4 caractères par token. Les modèles qui découpent le texte en davantage de tokens (Claude) présentent une part non attribuée plus importante, qui inclut aussi les ajouts du fournisseur.',
    'Automatic compaction is off for {0}.': 'La compaction automatique est désactivée pour {0}.',
    '{0}% of the model window': '{0}% de la fenêtre du modèle',
    '{0} tokens': '{0} tokens',
    ' or ': ' ou ',
    ' , whichever comes first.': ' , selon le premier seuil atteint.',
    '{0} compacts a conversation at {1}{2}': '{0} compacte une conversation à {1}{2}',
    'The compaction threshold of {0} is not measured.':
      'Le seuil de compaction de {0} n’est pas mesuré.',
    'No compaction recorded for {0} in this period.':
      'Aucune compaction enregistrée pour {0} sur cette période.',
    '{0} in this selection.': '{0} dans cette sélection.',
    ' · API-equivalent cost not measured.': ' · coût équivalent API non mesuré.',
    ' · API-equivalent cost: {0} in total, {1} on average.':
      ' · coût équivalent API : {0} au total, {1} en moyenne.',
    ' with sub-agents, ranked by total cost (own cost + sub-agents).':
      ' avec sous-agents, classées par coût total (coût propre + sous-agents).',
    '■ Own cost　▧ Sub-agents': '■ Coût propre　▧ Sous-agents',
    ', from {0} to {1}': ', du {0} au {1}',
    'Show all ({0})': 'Tout afficher ({0})',
    'Duration and cost of {0} tasks': 'Durée et coût de {0} tâches',
    'Duration and cost of tasks': 'Durée et coût des tâches',
    'Active time on a log scale · dot size: API-equivalent cost · circled: the 10 most expensive and the 10 longest':
      'Temps actif sur une échelle logarithmique · taille du point : coût équivalent API · entourés : les 10 plus coûteux et les 10 plus longs',
    'Untitled task': 'Tâche sans titre',
    Task: 'Tâche',
    'model not measured': 'modèle non mesuré',
    'level not measured': 'niveau non mesuré',
    'Rise: ': 'Hausse : ',
    'Could not load the quotas: ': 'Impossible de charger les quotas : ',
    'Could not load the context data: ': 'Impossible de charger les données de contexte : ',
    'The reserve could not be saved. Try again.': 'Impossible d’enregistrer la réserve. Réessayez.',
    'The forecast is the highest of the four estimates; what is left to spare is 100% minus the reserve minus the forecast. A reading older than 15 minutes is not used. Percentages of different windows or subscriptions are never added.':
      'La prévision est la plus élevée des quatre estimations ; la marge correspond à 100 % moins la réserve et la prévision. Un relevé de plus de 15 minutes n’est pas utilisé. Les pourcentages de périodes ou d’abonnements différents ne sont jamais additionnés.',
    'Levels come from tool calls, active time and model calls. Costs are API-rate equivalents; subscriptions are not billed per token.':
      'Les niveaux dépendent des appels d’outils, du temps actif et des appels au modèle. Les coûts sont les équivalents aux tarifs API ; les abonnements ne sont pas facturés au token.',
    'A task is a Kanban card, a sub-agent run or one chat request started in the selected period. Levels come from tool calls, active time and model calls.':
      'Une tâche est une carte Kanban, une exécution de sous-agent ou une conversation commencée pendant la période sélectionnée. Les niveaux dépendent des appels d’outils, du temps actif et des appels au modèle.',
  });
  Object.assign(locales.fr, { '{0} to {1}': 'du {0} au {1}', 'total: ': 'total : ' });
  Object.assign(locales.en, {
    'plural:more session': 'more session',
    'plural:more sessions': 'more sessions',
    'plural:simple task': 'simple task',
    'plural:simple tasks': 'simple tasks',
    'plural:medium task': 'medium task',
    'plural:medium tasks': 'medium tasks',
    'plural:hard task': 'hard task',
    'plural:hard tasks': 'hard tasks',
  });
  Object.assign(locales.fr, {
    'plural:simple task': 'tâche simple',
    'plural:simple tasks': 'tâches simples',
    'plural:medium task': 'tâche moyenne',
    'plural:medium tasks': 'tâches moyennes',
    'plural:hard task': 'tâche difficile',
    'plural:hard tasks': 'tâches difficiles',
    'Start size is the tokens of the first model call of each new conversation, as recorded by Usage since installation. Causes are estimated from the prompt and tool list Hermes stored. The change compares the median of the last 24 h with the median of the 7 days before, from {0}, for cards and chats only: each scheduled job, one-shot and sub-agent has its own prompt.':
      'La taille initiale correspond aux tokens du premier appel au modèle de chaque nouvelle conversation, enregistrés par Usage depuis son installation. Les causes sont estimées à partir du prompt et de la liste d’outils enregistrés par Hermes. La variation compare la médiane des dernières 24 h à celle des 7 jours précédents, à partir de {0}, uniquement pour les cartes et conversations : chaque tâche planifiée, exécution ponctuelle et sous-agent possède son propre prompt.',
    ' A rise of {0}% or more creates one Kanban card.':
      ' Une hausse d’au moins {0} % crée une carte Kanban.',
    'Quotas are not set up: set the plugin setting quota_file to a JSON file of subscription readings, in the format given in docs/quota-signal.md.':
      'Les quotas ne sont pas configurés : indiquez dans le réglage quota_file du plugin un fichier JSON de relevés d’abonnement, au format décrit dans docs/quota-signal.md.',
    'Could not read the data.': 'Impossible de lire les données.',
    'Quota reading unavailable: ': 'Relevé de quota indisponible : ',
    'Quota samples unavailable: ': 'Échantillons de quotas indisponibles : ',
    'Recorded quota history unavailable: ': 'Historique des quotas indisponible : ',
    'Kanban unavailable: ': 'Kanban indisponible : ',
    'Kanban usage unavailable: ': 'Utilisation Kanban indisponible : ',
    'Reserves unavailable: ': 'Réserves indisponibles : ',
    'Invalid subscription reading': 'Relevé d’abonnement invalide',
    'Invalid quota window': 'Période de quota invalide',
    '{0} is outside the last {1}.': '{0} est en dehors des {1}.',
    'Tasks are listed for the last 90 days only.':
      'Les tâches ne sont affichées que pour les 90 derniers jours.',
    'Models are listed for the last 90 days only.':
      'Les modèles ne sont affichés que pour les 90 derniers jours.',
    'most expensive': 'plus coûteuse',
    longest: 'plus longue',
    '+{0} more at the same spot': '+{0} autres au même endroit',
    '1 task is hidden behind a more expensive dot. Hover the dot to see it.':
      '1 tâche est masquée derrière un point plus coûteux. Survolez ce point pour la voir.',
    '{0} tasks are hidden behind more expensive dots. Hover a dot to see them.':
      '{0} tâches sont masquées derrière des points plus coûteux. Survolez un point pour les voir.',
    'median active time': 'durée active médiane',
    '{0} longest tasks': '{0} tâches les plus longues',
    '{0} most recent tasks': '{0} tâches les plus récentes',
    'Show {0}': 'Afficher {0}',
    'plural:more session': 'session supplémentaire',
    'plural:more sessions': 'sessions supplémentaires',
  });
  Object.assign(locales.en, { '{0} · cost: {1} · tokens: {2}': '{0} · cost: {1} · tokens: {2}' });
  Object.assign(locales.fr, { '{0} · cost: {1} · tokens: {2}': '{0} · coût : {1} · tokens : {2}' });
  const messageIds = new Map(
    [...new Set([...Object.keys(locales.en), ...Object.keys(locales.fr)])].map((key, i) => [
      key,
      'm' + i,
    ]),
  );
  // biome-ignore lint/correctness/noUnusedVariables: used by the footer build_desktop.py appends to desktop/plugin.js
  const bundles = Object.fromEntries(
    Object.entries(locales).map(([lang, messages]) => [
      lang,
      {
        ...messages,
        __messages: Object.fromEntries(
          [...messageIds].flatMap(([key, id]) =>
            key in messages ? [[id, messages[key]]] : lang === 'en' ? [[id, key]] : [],
          ),
        ),
      },
    ]),
  );
  const tr = (key, ...args) =>
    (
      pluginContext?.i18n?.t(messageIds.has(key) ? '__messages.' + messageIds.get(key) : key) || key
    ).replace(/\{(\d+)\}/g, (_, i) => args[i] ?? '');
  const warning = (text) => {
    if (text === 'Recorded calls unavailable')
      return pluginContext?.i18n?.t('recordedCallsUnavailable') || text;
    for (const prefix of [
      'Quota reading unavailable: ',
      'Quota samples unavailable: ',
      'Recorded quota history unavailable: ',
      'Kanban unavailable: ',
      'Kanban usage unavailable: ',
      'Reserves unavailable: ',
    ])
      if (text.startsWith(prefix)) return tr(prefix) + text.slice(prefix.length);
    return tr(text);
  };
  const icons = {
    context: 'M12 3 3 8l9 5 9-5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
    quotas: 'M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0',
    costs: 'M12 2v20M17 5H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6',
    models: 'M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7',
    leads: 'M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11M9 21h6',
    tasks: 'M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2',
    'cache-writes': 'M4 5h16v14H4zM7 9h10M7 13h7',
    'cache-reuse': 'M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5',
    'cost-per-million': 'M3 18l6-6 4 3 8-9M16 6h5v5',
    'dominant-project': 'M3 6h7l2 2h9v10H3z',
    subagents: 'M12 4v5M5 20v-5h14v5M5 15v-3h14v3',
  };
  icons['simple-on-expensive-model'] = 'M4 20h16M6 17l4-5 4 3 4-9M15 6h3v3';
  Object.assign(icons, {
    copy: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
    check: 'M20 6 9 17l-5-5',
    done: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM9 12l2 2 4-4',
    running: 'M21 12a9 9 0 1 1-6.219-8.56',
    ready: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM10 8l6 4-6 4z',
    blocked: 'M7.9 20A9 9 0 1 0 4 16.1L2 22zM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01',
  });
  const Icon = ({ name }) =>
    h(
      'svg',
      {
        className: 'hm-icon',
        viewBox: '0 0 24 24',
        width: 18,
        height: 18,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      h('path', { d: icons[name] || icons.leads }),
    );
  const metrics = [
    ['cost', 'Cost'],
    ['tokens', 'Tokens'],
  ];
  const kinds = { card: 'Card', subagent: 'Sub-agent', chat: 'Chat request' };
  const billings = { included: 'Included', billed: 'Billed', unknown: 'Unknown' };
  // Dates, days and buckets follow the timezone sent by the server; the browser's one until then.
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const formats = new Map(),
    walls = new Map(),
    times = new Map();
  const setZone = (next) => {
    if (!next || next === zone) return;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: next });
    } catch (_) {
      return;
    }
    zone = next;
    formats.clear();
    walls.clear();
    times.clear();
  };
  const format = (kind, opts) => {
    const locale = pluginContext?.i18n?.t('locale') || 'en-US',
      key = locale + kind + JSON.stringify(opts);
    let f = formats.get(key);
    if (!f) {
      f =
        kind === 'n'
          ? new Intl.NumberFormat(locale, opts)
          : new Intl.DateTimeFormat(locale, Object.assign({ timeZone: zone }, opts));
      formats.set(key, f);
    }
    return f;
  };
  // The local clock reading of an instant, written as if it were UTC.
  const wall = (t) => {
    const s = Math.floor(t);
    let w = walls.get(s);
    if (w === undefined) {
      const p = {};
      for (const x of format('d', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date(s * 1000)))
        p[x.type] = Number(x.value);
      w = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 1000;
      walls.set(s, w);
    }
    return w;
  };
  const dayKey = (t) => new Date(wall(t) * 1000).toISOString().slice(0, 10);
  // The instant a local hour of a local day begins. A repeated hour takes its first occurrence, a skipped one the instant after the gap.
  const localTime = (day, hour = 0) => {
    const key = day + ' ' + hour;
    let t = times.get(key);
    if (t === undefined) {
      const target = Date.parse(day + 'T00:00:00Z') / 1000 + hour * 3600,
        tries = [-86400, 86400].map((d) => target - (wall(target + d) - (target + d))),
        exact = tries.filter((x) => wall(x) === target);
      t = exact.length ? Math.min(...exact) : Math.max(...tries);
      times.set(key, t);
    }
    return t;
  };
  const bucketStart = (t, step) => {
    if (step >= 86400) return localTime(dayKey(t));
    const offset = wall(t) - Math.floor(t);
    return Math.floor((t + offset) / step) * step - offset;
  };
  const number = (v, digits = 1) =>
    v == null || !Number.isFinite(Number(v))
      ? tr('not measured')
      : format('n', { maximumFractionDigits: digits }).format(v);
  const compact = (v) =>
    v == null
      ? tr('not measured')
      : Math.abs(v) >= 1e9
        ? number(v / 1e9) + tr('B')
        : Math.abs(v) >= 1e6
          ? number(v / 1e6) + 'M'
          : Math.abs(v) >= 1e3
            ? number(v / 1e3) + tr('K')
            : number(v);
  const money = (v) =>
    v == null
      ? tr('not measured')
      : '$' +
        format(
          'n',
          Math.abs(v) >= 100
            ? { maximumFractionDigits: 0 }
            : { minimumFractionDigits: 2, maximumFractionDigits: 2 },
        ).format(v);
  const plural = (n, one, many) =>
    number(n, 0) +
    ' ' +
    (locales.en['plural:' + (n === 1 ? one : many)]
      ? pluginContext
        ? tr('plural:' + (n === 1 ? one : many))
        : locales.en['plural:' + (n === 1 ? one : many)]
      : n === 1
        ? one
        : many);
  // Six theme colours: beyond six series, the smallest are grouped so no colour names two models.
  const topSeries = (names, points) => {
    if (names.length <= 6) return { names, points };
    const sums = names.map((_, i) => points.reduce((n, [, v]) => n + (v[i] || 0), 0)),
      order = names.map((_, i) => i).sort((a, b) => sums[b] - sums[a]),
      kept = order.slice(0, 5),
      rest = order.slice(5);
    return {
      names: [...kept.map((i) => names[i]), tr('Other (') + rest.length + ')'],
      points: points.map(([t, v]) => [
        t,
        [
          ...kept.map((i) => v[i]),
          rest.some((i) => v[i] != null) ? rest.reduce((n, i) => n + (v[i] || 0), 0) : null,
        ],
      ]),
    };
  };
  const pct = (v) => (v == null ? tr('not measured') : number(v) + '%');
  const date = (v, opts) => {
    if (v == null) return tr('not measured');
    const year = format('d', { year: 'numeric' });
    return format(
      'd',
      Object.assign(
        { hourCycle: 'h23' },
        opts ||
          Object.assign(
            { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
            year.format(new Date(v * 1000)) !== year.format(new Date()) ? { year: 'numeric' } : {},
          ),
      ),
    ).format(new Date(v * 1000));
  };
  const duration = (v) =>
    v == null ? tr('not measured') : v < 60 ? number(v) + ' min' : number(v / 60) + ' h';
  const delta = (value, previous) => {
    if (value == null || previous == null || previous === 0) return null;
    const p = ((value - previous) / Math.abs(previous)) * 100;
    return Math.abs(p) < 0.5 ? '= stable' : (p > 0 ? '▲ +' : '▼ −') + number(Math.abs(p), 0) + '%';
  };
  // Web fetchJSON throws an error with status 404 and the server's sentence; desktop ctx.rest may only keep a "404: <body>" message.
  const hasStatus = (e, code) =>
    e?.status === code ||
    new RegExp("^(?:Error invoking remote method '[^']*': Error: )?" + code + '\\b').test(
      String(e?.message),
    );
  const isMissing = (e) => hasStatus(e, 404);
  // A missing measurement is distinct from both "All" (null) and any literal model name.
  const unmeasured = Symbol('not measured');
  const fieldMatches = (actual, wanted) =>
    wanted === unmeasured ? !actual : !wanted || actual === wanted;
  function readAddress() {
    const query =
      desktop && location.hash.startsWith('#/usage')
        ? location.hash.split('?')[1] || ''
        : location.search;
    const p = new URLSearchParams(query),
      tab = p.get('tab'),
      days = Number(p.get('days'));
    const from = Number(p.get('from')),
      to = Number(p.get('to'));
    return {
      tab: tabs.some((t) => t[0] === tab) ? tab : 'costs',
      view: p.get('view') || null,
      days: [1, 7, 30, 90].includes(days) ? days : 7,
      project: p.get('project') || null,
      model: p.get('model') || (p.get('modelMissing') === '1' ? unmeasured : null),
      level: p.get('level') || (p.get('levelMissing') === '1' ? unmeasured : null),
      type: p.get('type') || null,
      sub: p.get('sub') || null,
      day:
        /^\d{4}-\d{2}-\d{2}$/.test(p.get('day') || '') && Number.isFinite(Date.parse(p.get('day')))
          ? p.get('day')
          : null,
      metric: p.get('metric') === 'tokens' ? 'tokens' : 'cost',
      sort: p.get('sort') || 'cost',
      dir: p.get('dir') === 'asc' ? 'asc' : 'desc',
      q: p.get('q') || '',
      range:
        p.has('from') && p.has('to') && Number.isFinite(from) && Number.isFinite(to) && from < to
          ? [from, to]
          : null,
    };
  }
  function writeAddress(state, zoomHistory) {
    const p = new URLSearchParams();
    for (const key of [
      'tab',
      'sub',
      'view',
      'days',
      'project',
      'model',
      'level',
      'type',
      'day',
      'metric',
      'sort',
      'dir',
      'q',
    ]) {
      if (state[key] === unmeasured) p.set(key + 'Missing', '1');
      else if (state[key]) p.set(key, state[key]);
    }
    if (state.range) {
      p.set('from', state.range[0]);
      p.set('to', state.range[1]);
    }
    if (desktop) {
      if (!location.hash.startsWith('#/usage')) return;
      history.pushState(
        { hmZoom: zoomHistory },
        '',
        location.pathname + location.search + '#/usage?' + p,
      );
    } else {
      const u = new URL(location.href);
      u.search = p.toString();
      history.pushState({ hmZoom: zoomHistory }, '', u);
    }
  }
  // Kanban has no card deep link. Copy the complete ID for its search instead.
  async function copyText(value) {
    try {
      if (
        typeof pluginContext?.os?.writeClipboard === 'function' &&
        (await pluginContext.os.writeClipboard(value)) !== false
      )
        return true;
    } catch (_) {}
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) {}
    let area;
    try {
      area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(area);
      area.select();
      return document.execCommand('copy');
    } catch (_) {
      return false;
    } finally {
      area?.remove();
    }
  }
  function CopyButton({
    value,
    buttonRef,
    text,
    tip = tr('Copy card ID {0}', value),
    label = tip,
    className = 'hm-card-id',
  }) {
    const [state, setState] = useState(''),
      timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    async function run(e) {
      e.preventDefault();
      e.stopPropagation();
      const ok = await copyText(value);
      setState(ok ? 'Copied' : 'Failed');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState(''), 2000);
    }
    return h(
      'button',
      {
        ref: buttonRef,
        type: 'button',
        className: className + (state === 'Copied' ? ' copied' : ''),
        title: tip,
        'data-tip': tip,
        'aria-label': label,
        onClick: run,
      },
      h(Icon, { name: state === 'Copied' ? 'check' : 'copy' }),
      h(
        'span',
        { 'aria-live': 'polite' },
        (state ? tr(state) : text) || String(value).replace(/^t_/, '').slice(0, 6),
      ),
    );
  }
  const cardId = (u, buttonRef) =>
    u.card_id ? h(CopyButton, { value: u.card_id, buttonRef }) : null;
  // Puts a fixed tooltip beside the point, inside the visible part of the panel.
  function placeTip(tip, px, py) {
    const view = document.documentElement,
      panel = tip.closest('.hm-root').getBoundingClientRect();
    // Measured from 0,0: its box says where that is, even if the host or the frame contains fixed elements.
    tip.style.left = tip.style.top = '0px';
    const box = tip.getBoundingClientRect();
    const at = (point, size, start, end) =>
      Math.max(
        start + 8,
        Math.min(end - size - 8, point + 14 + size > end - 8 ? point - size - 14 : point + 14),
      );
    tip.style.left =
      at(px, box.width, Math.max(0, panel.left), Math.min(view.clientWidth, panel.right)) -
      box.left +
      'px';
    tip.style.top =
      at(py, box.height, Math.max(0, panel.top), Math.min(view.clientHeight, panel.bottom)) -
      box.top +
      'px';
  }
  const fixBoardKey = 'hermes-metrics.fix-board';
  function FixDialog({ lead, days, onClose, onDone }) {
    const [data, setData] = useState(null),
      [board, setBoard] = useState(''),
      [error, setError] = useState(''),
      [busy, setBusy] = useState(false),
      [loading, setLoading] = useState(true);
    const box = useRef(null),
      sending = useRef(false),
      live = useRef(true);
    const post = (path, body) =>
      SDK.fetchJSON(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days, key: lead.key, ...body }),
      });
    const gone = 'This finding is no longer in the list. Refresh the page.';
    const load = async (note = '') => {
      setData(null);
      setError(note);
      setLoading(true);
      try {
        const next = await post('fix/preview', tr('locale') === 'fr-FR' ? { language: 'fr' } : {});
        if (!live.current) return;
        if (next.card) {
          onDone(next.card);
          return;
        }
        let last = null;
        try {
          last = localStorage.getItem(fixBoardKey);
        } catch (_) {}
        setBoard(next.boards.some((b) => b.slug === last) ? last : next.board);
        setData(next);
      } catch (err) {
        if (live.current) setError(isMissing(err) ? gone : 'The preview could not be loaded.');
      } finally {
        if (live.current) setLoading(false);
      }
    };
    useEffect(() => {
      live.current = true;
      box.current.showModal();
      load();
      return () => {
        live.current = false;
      };
    }, []);
    const send = async () => {
      if (sending.current) return;
      sending.current = true;
      setBusy(true);
      setError('');
      try {
        localStorage.setItem(fixBoardKey, board);
      } catch (_) {}
      try {
        const card = await post('fix', { preview: data.preview, board });
        if (live.current) onDone(card);
      } catch (err) {
        if (!live.current) return;
        if (hasStatus(err, 409) || hasStatus(err, 422))
          await load(
            hasStatus(err, 409)
              ? 'This preview expired. Review the new one.'
              : 'This board is no longer available. Choose another one.',
          );
        else setError(isMissing(err) ? gone : 'The card could not be created. Try again.');
      } finally {
        sending.current = false;
        if (live.current) setBusy(false);
      }
    };
    const id = 'hm-fix-title';
    return h(
      'dialog',
      {
        ref: box,
        className: 'hm-dialog',
        'aria-labelledby': id,
        onClose,
        onCancel: (e) => {
          if (sending.current) e.preventDefault();
        },
      },
      h('h3', { id }, tr('Review the card before sending')),
      data
        ? h(
            'div',
            { className: 'hm-dialog-body' },
            h(
              'dl',
              null,
              h('dt', null, tr('Title')),
              h('dd', null, (tr('locale') === 'fr-FR' && data.fr?.title) || data.title),
              h('dt', null, tr('Assigned to')),
              h('dd', null, data.assignee),
            ),
            h(
              'label',
              null,
              tr('Board'),
              h(
                'select',
                { value: board, disabled: busy, onChange: (e) => setBoard(e.target.value) },
                ...data.boards.map((b) =>
                  h(
                    'option',
                    { key: b.slug, value: b.slug },
                    b.name + (b.slug === data.board ? tr(' (current)') : ''),
                  ),
                ),
              ),
            ),
            h(
              'pre',
              { tabIndex: 0, 'aria-label': tr('Text of the card') },
              (tr('locale') === 'fr-FR' && data.fr?.body) || data.body,
            ),
          )
        : loading
          ? h('p', { role: 'status', className: 'hm-dialog-body' }, tr('Preparing the card…'))
          : null,
      error && h('p', { role: 'alert', className: 'hm-dialog-error' }, tr(error)),
      data &&
        h(
          'p',
          { id: 'hm-fix-note' },
          tr(
            'Send puts this title and text on the board you choose, including the session details shown here (task titles, costs, IDs); the worker assigned to the card can read them.',
          ),
        ),
      h(
        'div',
        { className: 'hm-dialog-actions' },
        h(
          'button',
          { type: 'button', disabled: busy, onClick: () => box.current.close() },
          tr('Cancel'),
        ),
        !data && !loading && error !== gone
          ? h('button', { type: 'button', onClick: () => load() }, tr('Try again'))
          : h(
              'button',
              {
                type: 'button',
                className: 'hm-primary',
                'aria-describedby': data ? 'hm-fix-note' : undefined,
                disabled: !data || busy,
                onClick: send,
              },
              busy ? tr('Sending…') : tr('Send'),
            ),
      ),
    );
  }
  function FixButton({ lead, days, card }) {
    const [local, setLocal] = useState(null),
      [open, setOpen] = useState(false);
    const sent = useRef(false),
      link = useRef(null),
      button = useRef(null);
    const value = card || local;
    useEffect(() => {
      if (value && sent.current) {
        sent.current = false;
        link.current?.focus();
      }
    }, [value]);
    const status =
      value &&
      ({ ready: 'Queued', running: 'In progress', blocked: 'Waiting for you', done: 'Done' }[
        value.status
      ] ||
        (value.status ? value.status[0].toUpperCase() + value.status.slice(1) : ''));
    if (value)
      return h(
        'span',
        { className: 'hm-fix' },
        cardId(value, link),
        h(
          'span',
          { className: 'hm-fix-status hm-fix-' + value.status },
          ['done', 'running', 'ready', 'blocked'].includes(value.status) &&
            h(Icon, { name: value.status }),
          tr(status),
        ),
      );
    return h(
      SDK.React.Fragment,
      null,
      h(
        'button',
        {
          type: 'button',
          ref: button,
          className: 'hm-primary',
          'aria-haspopup': 'dialog',
          onClick: () => setOpen(true),
        },
        tr('Fix me'),
      ),
      open &&
        h(FixDialog, {
          key: tr('locale'),
          lead,
          days,
          onClose: () => {
            setOpen(false);
            button.current?.focus();
          },
          onDone: (result) => {
            sent.current = true;
            setOpen(false);
            setLocal(result);
          },
        }),
    );
  }
  // Desktop only: the session behind a task, the only way in for a sub-agent or a chat request.
  icons.search = 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5';
  icons.open = 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5';
  icons.alert = 'M12 3 2 21h20L12 3zm0 6v5m0 3v1';
  function SessionButton({ unit }) {
    const [failed, setFailed] = useState(false);
    if (!unit.session_id || typeof host?.openSession !== 'function') return null;
    const label = tr(failed ? 'Could not open the session' : 'Open session');
    return h(
      SDK.React.Fragment,
      null,
      h(
        'button',
        {
          type: 'button',
          className: 'hm-session-icon',
          'aria-label': label,
          'data-tip': label,
          title: label,
          onClick: async () => {
            try {
              await host.openSession(unit.session_id);
              setFailed(false);
            } catch (_) {
              setFailed(true);
            }
          },
        },
        h(Icon, { name: failed ? 'alert' : 'open' }),
      ),
      h('span', { role: 'status', className: 'hm-sr' }, failed ? label : ''),
    );
  }
  const sessionButton = (u) => h(SessionButton, { unit: u });
  // Two lines at most; the whole title shows on hover and on keyboard focus.
  const taskLabel = (text, content = text) =>
    h(
      'span',
      {
        className: 'hm-task-label',
        'data-tip': text || undefined,
        tabIndex: text && typeof content === 'string' ? 0 : undefined,
      },
      content || tr('not measured'),
    );
  const cell = (x) =>
    x && typeof x === 'object' && 's' in x ? x : { v: x, s: typeof x === 'string' ? x : null };
  const col = (label, key, type = 'text', extra = {}) => ({
    label: tr(label),
    key,
    type,
    ...extra,
  });
  const costCol = () =>
    col('Cost', 'cost', 'num', { tip: tr('What these tokens would cost at API rates') });
  const val = (v, s) => ({ v, s: s ?? null });
  const num = (v, text) => val(v == null ? tr('not measured') : text, v);
  const meter = (v, max) =>
    h(
      'span',
      { className: 'hm-meter', 'aria-hidden': true },
      h('i', { style: { width: (max && v != null ? (100 * v) / max : 0) + '%' } }),
    );
  const costBar = (v, max) =>
    val(h('span', { className: 'hm-costcell' }, money(v), v != null && meter(v, max)), v);
  const animate = (node, frames, opts) =>
    node && typeof node.animate === 'function' ? MotionMini.animate(node, frames, opts) : null;
  const enter = (nodes) =>
    [...nodes].map((n, i) => {
      const a = animate(
        n,
        { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] },
        { duration: 0.25, delay: Math.min(i * 0.02, 0.2), ease: 'easeOut' },
      );
      a?.finished.then(() => {
        n.style.removeProperty('opacity');
        n.style.removeProperty('transform');
      });
      return a;
    });
  icons.refresh = 'M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5';
  icons.alert = 'M12 3 2 21h20L12 3zm0 6v5m0 3v1';
  icons.empty = 'M4 5h16v14H4zM8 12h8';
  function Dither() {
    const ref = useRef(null);
    useEffect(() => {
      const canvas = ref.current,
        ctx = canvas.getContext('2d'),
        bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      let frame = 0,
        last = 0,
        start = performance.now();
      const draw = (t) => {
        if (document.hidden) {
          frame = 0;
          return;
        }
        if (t - last >= 70) {
          last = t;
          const w = canvas.clientWidth,
            hgt = canvas.clientHeight,
            dpr = window.devicePixelRatio || 1;
          if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(hgt * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, hgt);
          ctx.fillStyle = getComputedStyle(canvas).color;
          const time = (t - start) / 1000,
            cell = 4;
          for (let x = 0; x < w; x += cell) {
            const col = Math.floor(x / 28);
            if (x % 28 >= 24) continue;
            const seed = Math.abs(Math.sin(col * 12.9898) * 43758.5453) % 1,
              height =
                hgt *
                (0.15 + 0.4 * seed + 0.3 * (0.5 + 0.5 * Math.sin(seed * 6.28 + time * 0.6))) *
                Math.min(1, 0.35 + time * 0.4);
            for (let y = 0; y < hgt; y += cell) {
              const depth = (hgt - y) / Math.max(1, height),
                density = Math.max(0, Math.min(1, (1 - depth) * 1.6));
              if (density > bayer[((y / cell) % 4) * 4 + ((x / cell) % 4)] / 16)
                ctx.fillRect(x, y, 3, 3);
            }
          }
        }
        frame = requestAnimationFrame(draw);
      };
      const visibility = () => {
        if (document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
        } else if (!frame) {
          last = 0;
          frame = requestAnimationFrame(draw);
        }
      };
      document.addEventListener('visibilitychange', visibility);
      frame = requestAnimationFrame(draw);
      return () => {
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', visibility);
      };
    }, []);
    return h('canvas', { ref, className: 'hm-dither', 'aria-hidden': true });
  }
  function Loading({ tab, days, failure }) {
    const ref = useRef(null),
      [elapsed, setElapsed] = useState(0);
    useEffect(() => {
      const start = Date.now(),
        timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
      return () => clearInterval(timer);
    }, []);
    useEffect(() => {
      const runs = [...ref.current.querySelectorAll('.hm-glint')].map((n, i) =>
        animate(
          n,
          { transform: ['translateX(-110%)', 'translateX(260%)'] },
          { duration: 2.4, delay: (i % 6) * 0.12, repeat: Infinity, ease: 'linear' },
        ),
      );
      return () =>
        runs.forEach((r) => {
          r?.cancel();
        });
    }, [tab]);
    const bar = (width, height) =>
      h('i', { className: 'hm-sk', style: { width, height } }, h('b', { className: 'hm-glint' }));
    return h(
      'div',
      { ref, className: 'hm-loading' },
      h(
        'p',
        { role: 'status', className: 'hm-pending' },
        tab === 'quotas'
          ? tr('Reading the quotas…')
          : failure
            ? tr('No figures for this period yet.')
            : (pluginContext?.i18n?.t('locale') === 'fr-FR'
                ? 'Calcul des ' +
                  (days === 1 ? 'dernières 24 heures' : days + ' derniers jours') +
                  '.'
                : 'Calculating the last ' + (days === 1 ? '24 hours' : days + ' days') + '.') +
              (days >= 30 ? ' ' + tr('This can take a minute.') : '') +
              ' ' +
              tr('Figures appear as soon as it is done.'),
        elapsed >= 2 && h('span', { 'aria-hidden': true }, ' ' + elapsed + ' s'),
      ),
      h(
        'div',
        { 'aria-hidden': true },
        tab === 'quotas'
          ? Array.from({ length: 3 }, (_, i) =>
              h(
                'div',
                { className: 'hm-skeleton-card hm-q-skeleton', key: i },
                bar('30%', 14),
                bar('100%', 14),
                bar('55%', 12),
              ),
            )
          : [
              tab === 'costs' &&
                h(
                  'div',
                  null,
                  h(
                    'div',
                    { className: 'hm-figures' },
                    ...Array.from({ length: 4 }, (_, i) =>
                      h(
                        'div',
                        { className: 'hm-figure', key: i },
                        bar('55%', 12),
                        bar('45%', 24),
                        bar('70%', 10),
                      ),
                    ),
                  ),
                  h(Dither),
                ),
              ...Array.from({ length: tab === 'leads' ? 3 : 5 }, (_, i) =>
                h(
                  'div',
                  { className: tab === 'leads' ? 'hm-skeleton-card' : 'hm-skeleton-row', key: i },
                  bar('45%', 12),
                  bar('75%', 12),
                  bar('25%', 12),
                ),
              ),
            ],
      ),
    );
  }
  function BusyBar() {
    const ref = useRef(null);
    useEffect(() => {
      const a = animate(
        ref.current,
        { transform: ['translateX(-110%)', 'translateX(350%)'] },
        { duration: 1.8, repeat: Infinity, ease: 'linear' },
      );
      return () => a?.cancel();
    }, []);
    return h('div', { className: 'hm-busy', 'aria-hidden': true }, h('i', { ref }));
  }
  function Alert({ children, retry }) {
    return h(
      'div',
      { role: 'alert', className: 'hm-alert' },
      h(Icon, { name: 'alert' }),
      h('span', null, children),
      retry && h('button', { type: 'button', onClick: retry }, tr('Retry')),
    );
  }
  function Empty({ children, action, onClick }) {
    return h(
      'div',
      { className: 'hm-empty' },
      h(Icon, { name: 'empty' }),
      h('p', null, children),
      action && h('button', { type: 'button', onClick }, action),
    );
  }
  const taskFields = [
    'started_at',
    'kind',
    'profile',
    'project',
    'title',
    'model',
    'level',
    'active_s',
    'tool_calls',
    'api_calls',
    'tokens',
    'cost_usd',
    'card_id',
    'session_id',
  ];
  function csvField(value) {
    if (value == null) return '';
    if (typeof value !== 'string') return String(value);
    const text = /^[=+@\t\r-]/.test(value) ? "'" + value : value;
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  function downloadTasks(tasks, days) {
    const rows = tasks.map((task) =>
      taskFields
        .map((key) => {
          const value = task[key];
          return csvField(
            key === 'started_at' && value != null ? new Date(value * 1000).toISOString() : value,
          );
        })
        .join(','),
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([[taskFields.join(','), ...rows, ''].join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    link.download = 'usage-tasks-' + days + 'd.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function sortRows(rows, sort) {
    return rows
      .map((r, i) => ({ r, i }))
      .sort((a, b) => {
        const x = cell(a.r[sort.col]).s,
          y = cell(b.r[sort.col]).s;
        if (x == null || y == null) return x == null ? (y == null ? a.i - b.i : 1) : -1;
        const c =
          typeof x === 'number' && typeof y === 'number'
            ? x - y
            : String(x).localeCompare(String(y), 'en', { sensitivity: 'base', numeric: true });
        return c ? (sort.dir === 'asc' ? c : -c) : a.i - b.i;
      });
  }
  const arrows = (active, dir) =>
    h(
      'svg',
      {
        'aria-hidden': true,
        width: 10,
        height: 14,
        viewBox: '0 0 12 16',
        fill: 'none',
        stroke: 'currentColor',
      },
      h('path', {
        d: 'M2 6l4-4 4 4',
        opacity: active && dir === 'asc' ? 1 : 0.35,
        strokeWidth: active && dir === 'asc' ? 2.4 : 1.4,
      }),
      h('path', {
        d: 'M2 10l4 4 4-4',
        opacity: active && dir === 'desc' ? 1 : 0.35,
        strokeWidth: active && dir === 'desc' ? 2.4 : 1.4,
      }),
    );
  function Table({
    head,
    rows,
    rowTips = [],
    sortKey,
    sortDir,
    onSort,
    rowGroups,
    toolbar,
    emptyText,
  }) {
    const [expanded, setExpanded] = useState(false),
      [local, setLocal] = useState(null);
    if (!rows.length && !toolbar) return h(Empty, null, tr('No results for this selection.'));
    const cols = head.map((x) => (typeof x === 'string' ? { label: x, key: x, type: 'text' } : x));
    const defaultCol = Math.max(
      0,
      cols.findIndex(
        (x) =>
          x.main ||
          x.key === 'cost' ||
          x.label === 'Cost' ||
          x.label === tr('API-equivalent cost') ||
          x.label === 'Total',
      ),
    );
    const chosen = onSort
      ? {
          col: Math.max(
            0,
            cols.findIndex((x) => x.key === sortKey),
          ),
          dir: sortDir || 'desc',
        }
      : local || { col: defaultCol, dir: 'desc' };
    const choose = (col, reverse = false) => {
      const next = {
        col,
        dir:
          chosen.col === col && reverse
            ? chosen.dir === 'asc'
              ? 'desc'
              : 'asc'
            : cols[col].type === 'num'
              ? 'desc'
              : 'asc',
      };
      if (onSort) onSort(cols[col].key, next.dir);
      else setLocal(next);
    };
    const list = sortRows(rows, chosen);
    const visible = expanded ? list : list.slice(0, 10);
    const grouped = rowGroups
      ? visible.reduce((groups, item) => {
          const key = rowGroups[item.i] || 'No project';
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(item);
          return groups;
        }, new Map())
      : null;
    const row = ({ r, i }) =>
      h(
        'tr',
        { key: i, 'data-tip': rowTips[i] || undefined },
        ...r.map((v, j) =>
          h(
            'td',
            {
              key: j,
              'data-label': cols[j].key === 'sessionOpen' ? '' : cols[j].label,
              className:
                cols[j].key === 'sessionOpen'
                  ? 'hm-session-cell'
                  : cols[j].type === 'num' && !cols[j].left
                    ? 'hm-number'
                    : undefined,
            },
            cell(v).v,
          ),
        ),
      );
    return h(
      'div',
      null,
      toolbar?.(list),
      !list.length
        ? h('p', null, emptyText)
        : h(
            'div',
            { className: 'hm-sortbar' },
            h(
              'label',
              null,
              tr('Sort by'),
              h(
                'select',
                { value: chosen.col, onChange: (e) => choose(Number(e.target.value)) },
                ...cols.map((x, i) =>
                  x.sortable === false ? null : h('option', { key: i, value: i }, x.label),
                ),
              ),
            ),
            h(
              'button',
              { type: 'button', onClick: () => choose(chosen.col, true) },
              chosen.dir === 'asc' ? tr('Ascending ↑') : tr('Descending ↓'),
            ),
          ),
      list.length > 0 &&
        h(
          'table',
          { className: 'hm-table' + (cols.some((x) => x.width) ? ' hm-table-sized' : '') },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              ...cols.map((x, i) =>
                h(
                  'th',
                  {
                    key: i,
                    scope: 'col',
                    style: x.width ? { width: x.width } : undefined,
                    className:
                      x.key === 'sessionOpen'
                        ? 'hm-session-cell'
                        : x.type === 'num' && !x.left
                          ? 'hm-number'
                          : undefined,
                    'aria-sort':
                      x.sortable === false
                        ? undefined
                        : chosen.col === i
                          ? chosen.dir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none',
                    'data-tip': x.tip,
                  },
                  x.sortable === false
                    ? x.key === 'sessionOpen'
                      ? h('span', { className: 'hm-sr' }, x.label)
                      : x.label
                    : h(
                        'button',
                        { type: 'button', className: 'hm-sort', onClick: () => choose(i, true) },
                        x.label,
                        arrows(chosen.col === i, chosen.dir),
                      ),
                ),
              ),
            ),
          ),
          ...(grouped
            ? [...grouped].map(([name, items]) =>
                h(
                  'tbody',
                  { key: name, className: 'hm-task-group', 'aria-label': name },
                  h(
                    'tr',
                    { className: 'hm-group-heading' },
                    h('th', { scope: 'rowgroup', colSpan: cols.length }, name),
                  ),
                  ...items.map(row),
                ),
              )
            : [h('tbody', { key: 'rows' }, ...visible.map(row))]),
        ),
      !expanded &&
        rows.length > 10 &&
        h(
          'button',
          { type: 'button', className: 'hm-expand', onClick: () => setExpanded(true) },
          tr('Show {0} more', rows.length - 10),
        ),
    );
  }
  const useMemo = SDK.React.useMemo;
  const unpack = (cols, rows) =>
    (rows || []).map((row) => Object.fromEntries((cols || []).map((c, i) => [c, row[i]])));
  const median = (a) => {
    const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y),
      n = s.length;
    return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null;
  };
  const sec = (x) =>
    x == null ? tr('not measured') : x < 60 ? number(x) + ' s' : duration(x / 60);
  const levelNames = ['simple', 'medium', 'hard'];
  const fmtLevel = (l) =>
    tr({ simple: 'Simple', medium: 'Medium', hard: 'Hard' }[l] || 'not measured');
  function Level({ level, text = false }) {
    if (!levelNames.includes(level)) return h('span', null, tr('not measured'));
    const name = fmtLevel(level),
      filled = levelNames.indexOf(level) + 1;
    return h(
      'span',
      { className: 'hm-level hm-level-' + level, 'data-tip': name },
      h(
        'svg',
        { viewBox: '0 0 24 20', width: 22, height: 18, 'aria-hidden': true },
        ...[7, 13, 19].map((height, i) =>
          h('rect', {
            key: i,
            x: 1.5 + i * 8,
            y: 19.5 - height,
            width: 5,
            height: height - 0.5,
            rx: 1,
            fill: i < filled ? 'currentColor' : 'none',
            stroke: 'currentColor',
          }),
        ),
      ),
      h('span', { className: text ? undefined : 'hm-sr' }, name),
    );
  }
  const LevelLegend = () =>
    h(
      'div',
      { className: 'hm-legend hm-level-legend' },
      ...levelNames.map((level) => h(Level, { key: level, level, text: true })),
    );
  function Legend({ models = levelNames, hidden = [], toggle }) {
    if (models === levelNames) return h(LevelLegend);
    return h(
      'div',
      { className: 'hm-legend hm-model-legend' },
      ...models.map((m, i) =>
        h(
          toggle ? 'button' : 'span',
          toggle
            ? {
                key: m,
                type: 'button',
                'aria-pressed': !hidden.includes(m),
                onClick: () => toggle(m),
              }
            : { key: m },
          h('i', { className: 'hm-series hm-series-' + (i % 6) }),
          m,
        ),
      ),
    );
  }
  const plotX = (t, a, b) => 1000 * Math.max(0, Math.min(1, (t - a) / Math.max(1, b - a)));
  const slot = (t, step, a, b) => {
    const left = plotX(Math.max(a, t), a, b),
      right = plotX(Math.min(b, t + step), a, b),
      w = Math.max(0, right - left),
      width = Math.min(w, Math.max(0.5, w * 0.84));
    return { x: left + (w - width) / 2, width };
  };
  const shortTitle = (u) =>
    (u.title || tr('Task')).replace(/^Subagent:\s*/i, '').replace(/\s+#\d+$/, '');
  function tickLabel(t, step) {
    return date(
      t,
      step < 86400 ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' },
    );
  }
  function Plot({
    range,
    step,
    yticks,
    children,
    chartProps = {},
    bucketTicks,
    onSelect,
    onHover,
    onHoverEnd,
    under,
  }) {
    const ref = useRef(null),
      drag = useRef(null),
      [selection, setSelection] = useState(null);
    const pos = (e) => {
      const box = ref.current.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - box.left) / box.width));
    };
    const handlers =
      onSelect || onHover
        ? {
            ref,
            className: 'hm-svg' + (onSelect ? ' hm-select-chart' : ''),
            onPointerDown: (e) => {
              if (onHoverEnd) onHoverEnd();
              if (!onSelect || e.button !== 0) return;
              drag.current = pos(e);
              setSelection([drag.current, drag.current]);
              e.currentTarget.setPointerCapture(e.pointerId);
            },
            onPointerMove: (e) => {
              if (drag.current != null) setSelection([drag.current, pos(e)]);
              else if (onHover) onHover(e);
            },
            onPointerLeave: (e) => {
              if (onHoverEnd && e.pointerType !== 'touch') onHoverEnd();
            },
            onPointerUp: (e) => {
              if (drag.current == null) return;
              const start = drag.current,
                end = pos(e);
              drag.current = null;
              setSelection(null);
              if (Math.abs(end - start) > 0.008)
                onSelect([
                  Math.floor(range[0] + Math.min(start, end) * (range[1] - range[0])),
                  Math.ceil(range[0] + Math.max(start, end) * (range[1] - range[0])),
                ]);
              else if (onHover) onHover(e);
            },
            onPointerCancel: () => {
              drag.current = null;
              setSelection(null);
            },
          }
        : {};
    const [a, b] = range,
      count = bucketTicks ? bucketTicks.length : 5;
    const days = () => {
      const out = [];
      for (
        let t = bucketStart(a, step);
        t < b && out.length < 200;
        t = bucketStart(t + step * 1.5, step)
      )
        out.push(t);
      return out;
    };
    // Bars cover a day or more: one label under the middle of each bar. Shorter steps keep evenly spaced hours.
    const byBar = step >= 86400 || !!bucketTicks,
      ticks =
        bucketTicks ||
        (byBar
          ? days().filter((t) => Math.min(b, t + step) - Math.max(a, t) >= step / 2)
          : Array.from({ length: count }, (_, i) => a + ((b - a) * i) / (count - 1)));
    const tickAt = (t) => (byBar ? (Math.max(a, t) + Math.min(b, t + step)) / 2 : t);
    const thin = ticks.length <= 8 ? 1 : Math.ceil(ticks.length / 6);
    return h(
      'div',
      { className: 'hm-plot' },
      h(
        'div',
        { className: 'hm-y-axis' },
        ...yticks.map((t, i) =>
          h('span', { key: i, style: { bottom: 100 * t.pos + '%' } }, t.label),
        ),
      ),
      h(
        'div',
        { className: 'hm-plot-main' },
        h(
          'div',
          { className: 'hm-plot-area' },
          ...yticks.map((t, i) =>
            h('div', {
              key: 'grid' + i,
              className: 'hm-gridline',
              style: { bottom: 100 * t.pos + '%' },
            }),
          ),
          under,
          h(
            'svg',
            Object.assign(
              {
                className: 'hm-svg',
                preserveAspectRatio: 'none',
                viewBox: '0 0 1000 200',
                role: 'img',
              },
              chartProps,
              handlers,
            ),
            children,
            selection &&
              h('rect', {
                x: Math.min(...selection) * 1000,
                y: 0,
                width: Math.abs(selection[1] - selection[0]) * 1000,
                height: 200,
                className: 'hm-selection',
              }),
          ),
        ),
        h(
          'div',
          { className: 'hm-x-axis' + (byBar ? ' hm-x-axis-bars' : '') },
          ...ticks.map((t, i) =>
            h(
              'span',
              {
                key: i,
                className:
                  (i % thin ? 'hm-tick-extra ' : '') +
                  (i % Math.max(1, Math.ceil(ticks.length / 3)) ? 'hm-tick-mobile-extra' : ''),
                style: { left: (100 * (tickAt(t) - a)) / Math.max(1, b - a) + '%' },
              },
              tickLabel(t, step),
            ),
          ),
        ),
      ),
    );
  }
  function bands(range, step, entries, geometry) {
    const [a, b] = range;
    return entries.map(([t, text], i) => {
      const left = Math.max(a, t),
        right = Math.min(b, t + step);
      if (right <= left) return null;
      const g = geometry
        ? geometry(t, step, a, b)
        : { x: plotX(left, a, b), width: plotX(right, a, b) - plotX(left, a, b) };
      return h(
        'rect',
        {
          key: 'hover' + i,
          x: g.x,
          y: 0,
          width: g.width,
          height: 200,
          className: 'hm-hover-band',
          tabIndex: 0,
          'data-tip': text,
          'aria-label': text,
        },
        h('title', null, text),
      );
    });
  }
  function ActivityCurve({ calls, windowRange, onSelect }) {
    const [hidden, setHidden] = useState([]),
      [a, b] = windowRange,
      step = 3600,
      allModels = calls.models || [],
      bin = new Map();
    for (const [t, values] of calls.points || []) {
      if (t < a - step || t >= b) continue;
      const key = bucketStart(t, step);
      if (!bin.has(key))
        bin.set(
          key,
          allModels.map(() => null),
        );
      values.forEach((v, i) => {
        if (v != null) bin.get(key)[i] = (bin.get(key)[i] ?? 0) + v;
      });
    }
    const { names: models, points } = topSeries(
        allModels,
        [...bin].filter(([t]) => t < b && t + step > a).sort((x, y) => x[0] - y[0]),
      ),
      max = Math.max(
        1,
        ...points.map(([, v]) =>
          v.reduce((n, x, i) => n + (hidden.includes(models[i]) || x == null ? 0 : x), 0),
        ),
      );
    return h(
      'section',
      { className: 'hm-section hm-box' },
      h('h3', null, tr('Usage curve')),
      h('p', { className: 'hm-muted' }, tr('Drag across the chart to zoom into a period.')),
      h(
        Plot,
        {
          range: windowRange,
          step,
          yticks: [0, 1, 2, 3].map((i) => ({ pos: i / 3, label: compact((max * i) / 3) })),
          onSelect,
          chartProps: { id: 'chart', 'aria-label': tr('Usage curve by model') },
        },
        ...points.flatMap(([t, values], i) => {
          let bottom = 200;
          const { x: left, width } = slot(t, step, a, b);
          return values.map((v, j) => {
            if (hidden.includes(models[j]) || v == null) return null;
            const height = (200 * v) / max;
            bottom -= height;
            return h('rect', {
              key: i + '-' + j,
              x: left,
              y: bottom,
              width,
              height,
              className: 'hm-model-bar hm-model-bar-' + j + ' hm-model-fill-' + (j % 6),
            });
          });
        }),
        ...bands(
          windowRange,
          step,
          points.map(([t, v]) => [
            t,
            [
              date(t),
              ...models
                .map((m, i) => ({ m, value: v[i] }))
                .sort((x, y) => (y.value ?? -Infinity) - (x.value ?? -Infinity))
                .map((o) => o.m + ': ' + compact(o.value)),
            ].join('\n'),
          ]),
          slot,
        ),
      ),
      h(Legend, {
        models,
        hidden,
        toggle: (m) =>
          setHidden(hidden.includes(m) ? hidden.filter((x) => x !== m) : [...hidden, m]),
      }),
    );
  }
  function DotsChart({ units, range, step, onSelect }) {
    const [a, b] = range,
      base = useRef(null),
      over = useRef(null),
      probe = useRef(null),
      tip = useRef(null),
      grid = useRef(null),
      frame = useRef(0),
      pointer = useRef(null),
      [merged, setMerged] = useState(0);
    const model = useMemo(() => {
      let dmax = 36000,
        cmax = 0.000001;
      for (const u of units) {
        dmax = Math.max(dmax, u.active_s || 10);
        cmax = Math.max(cmax, u.cost_usd || 0);
      }
      const top = (key, label) =>
        units
          .filter((u) => u[key] != null)
          .sort((x, y) => y[key] - x[key])
          .slice(0, 10)
          .map((u, i) => [u, tr(label) + ' #' + (i + 1)]);
      const tags = new Map();
      for (const [u, t] of [...top('cost_usd', 'most expensive'), ...top('active_s', 'longest')])
        tags.set(u, [...(tags.get(u) || []), t]);
      const pts = units.map((u) => ({
        u,
        fx: plotX(u.started_at, a, b) / 1000,
        fy: Math.log(Math.max(10, u.active_s || 10) / 10) / Math.log(dmax / 10),
        r: 2 + 7 * Math.sqrt(Math.max(0, u.cost_usd || 0) / cmax),
        level: Math.max(0, levelNames.indexOf(u.level)),
        tags: tags.get(u),
        others: [],
      }));
      return { pts, dmax };
    }, [units, a, b, pluginContext?.i18n?.t('locale')]);
    const draw = () => {
      const c = base.current,
        o = over.current;
      if (!c || !o || !probe.current) return;
      const W = c.clientWidth,
        H = c.clientHeight,
        dpr = window.devicePixelRatio || 1;
      if (!W || !H) return;
      for (const el of [c, o]) {
        el.width = Math.round(W * dpr);
        el.height = Math.round(H * dpr);
      }
      const colors = [...probe.current.children].map((el) => getComputedStyle(el).fill),
        ring = colors.pop();
      let shown = model.pts.filter((p) => !p.tags),
        marked = model.pts.filter((p) => p.tags);
      if (model.pts.length > 2000) {
        const cells = new Map();
        for (const p of shown) {
          const k = Math.round((p.fx * W) / 3) * 100000 + Math.round(((1 - p.fy) * H) / 3),
            q = cells.get(k);
          if (!q) cells.set(k, { ...p, others: [] });
          else if ((p.u.cost_usd || 0) > (q.u.cost_usd || 0)) {
            cells.set(k, { ...p, others: [...q.others, q.u] });
          } else q.others.push(p.u);
        }
        shown = [...cells.values()];
      }
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const dot = (p, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colors[p.level] || ring;
        ctx.beginPath();
        ctx.arc(p.fx * W, (1 - p.fy) * H, p.r, 0, 2 * Math.PI);
        ctx.fill();
      };
      for (const p of shown) dot(p, 0.7);
      for (const p of marked) {
        dot(p, 1);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = ring;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.fx * W, (1 - p.fy) * H, p.r + 2.5, 0, 2 * Math.PI);
        ctx.stroke();
      }
      const G = 24,
        cells = new Map();
      for (const p of [...shown, ...marked]) {
        const k = Math.floor((p.fx * W) / G) * 10000 + Math.floor(((1 - p.fy) * H) / G);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(p);
      }
      grid.current = { G, cells, W, H, ring };
      setMerged(model.pts.length - shown.length - marked.length);
    };
    const hide = () => {
      if (tip.current) tip.current.hidden = true;
      const o = over.current;
      if (o) o.getContext('2d').clearRect(0, 0, o.width, o.height);
    };
    const pick = () => {
      frame.current = 0;
      const e = pointer.current,
        g = grid.current,
        c = base.current;
      if (!e || !g || !c) return;
      const box = c.getBoundingClientRect(),
        mx = ((e.x - box.left) * g.W) / box.width,
        my = ((e.y - box.top) * g.H) / box.height,
        gx = Math.floor(mx / g.G),
        gy = Math.floor(my / g.G),
        slack = e.touch ? 16 : 8;
      let best = null,
        bestD = Infinity;
      for (let i = gx - 1; i <= gx + 1; i++)
        for (let j = gy - 1; j <= gy + 1; j++)
          for (const p of g.cells.get(i * 10000 + j) || []) {
            const d = Math.hypot(p.fx * g.W - mx, (1 - p.fy) * g.H - my);
            if (d <= p.r + slack && d - p.r < bestD) {
              best = p;
              bestD = d - p.r;
            }
          }
      if (!best) {
        hide();
        return;
      }
      const o = over.current,
        dpr = o.width / g.W,
        ctx = o.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, g.W, g.H);
      ctx.strokeStyle = g.ring;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(best.fx * g.W, (1 - best.fy) * g.H, best.r + 4, 0, 2 * Math.PI);
      ctx.stroke();
      const u = best.u,
        t = tip.current;
      t.replaceChildren();
      const add = (value, cls) => {
        const el = document.createElement('div');
        el.className = cls;
        el.textContent = value;
        t.appendChild(el);
      };
      add(shortTitle(u), 'hm-tip-head');
      add(
        (u.model || tr('model not measured')) + ' · ' + sec(u.active_s) + ' · ' + money(u.cost_usd),
        'hm-tip-line',
      );
      add(
        date(u.started_at) + ' · ' + (u.level ? fmtLevel(u.level) : tr('level not measured')),
        'hm-tip-line',
      );
      if (best.tags) add(best.tags.join(' · '), 'hm-tip-line hm-tip-mark');
      if (best.others.length) {
        best.others
          .slice()
          .sort((x, y) => (y.cost_usd || 0) - (x.cost_usd || 0))
          .slice(0, 3)
          .forEach((v) => {
            add(money(v.cost_usd) + ' · ' + sec(v.active_s) + ' · ' + shortTitle(v), 'hm-tip-line');
          });
        add(tr('+{0} more at the same spot', number(best.others.length, 0)), 'hm-tip-more');
      }
      t.hidden = false;
      placeTip(t, e.x, e.y);
    };
    const onHover = (e) => {
      pointer.current = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
      if (!frame.current) frame.current = requestAnimationFrame(pick);
    };
    useEffect(() => {
      draw();
      const c = base.current;
      if (!c || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(() => {
        hide();
        draw();
      });
      ro.observe(c);
      return () => ro.disconnect();
    }, [model]);
    useEffect(() => {
      const close = (e) => {
        if (!e.target.closest?.('.hm-dots')) hide();
      };
      window.addEventListener('scroll', hide, true);
      document.addEventListener('pointerdown', close);
      return () => {
        window.removeEventListener('scroll', hide, true);
        document.removeEventListener('pointerdown', close);
        if (frame.current) cancelAnimationFrame(frame.current);
      };
    }, []);
    const yticks = [10, 60, 600, 3600, 36000].map((v) => ({
      pos: Math.log(v / 10) / Math.log(model.dmax / 10),
      label: sec(v),
    }));
    return h(
      'div',
      { className: 'hm-dots' },
      merged > 0 &&
        h(
          'p',
          { className: 'hm-muted' },
          merged === 1
            ? tr('1 task is hidden behind a more expensive dot. Hover the dot to see it.')
            : tr(
                '{0} tasks are hidden behind more expensive dots. Hover a dot to see them.',
                number(merged, 0),
              ),
        ),
      h(Plot, {
        range,
        step,
        yticks,
        onSelect,
        onHover,
        onHoverEnd: hide,
        under: [
          h('canvas', {
            key: 'base',
            ref: base,
            className: 'hm-dots-canvas',
            role: 'img',
            'aria-label': tr('Duration and cost of {0} tasks', number(units.length, 0)),
          }),
          h('canvas', { key: 'over', ref: over, className: 'hm-dots-canvas', 'aria-hidden': true }),
        ],
        chartProps: { 'aria-label': tr('Duration and cost of tasks') },
      }),
      h('div', { role: 'tooltip', className: 'hm-tooltip', ref: tip, hidden: true }),
      h(
        'svg',
        { ref: probe, className: 'hm-dots-probe', 'aria-hidden': true },
        ...[0, 1, 2].map((i) => h('circle', { key: i, className: 'hm-fill-' + i })),
        h('circle', { className: 'hm-dots-ring' }),
      ),
    );
  }
  function WorkCharts({ units, range, only, onSelect }) {
    const [showAll, setShowAll] = useState(false),
      [search, setSearch] = useState(''),
      [order, setOrder] = useState('recent'),
      [a, b] = range,
      step = b - a <= 3 * 86400 ? 3600 : 86400;
    const sorted = useMemo(
      () =>
        units
          .filter((u) =>
            (u.title || '').toLocaleLowerCase('en').includes(search.toLocaleLowerCase('en')),
          )
          .sort((x, y) =>
            order === 'long'
              ? (y.active_s ?? -1) - (x.active_s ?? -1) || y.started_at - x.started_at
              : y.started_at - x.started_at,
          ),
      [units, search, order],
    );
    const visible = showAll ? sorted : sorted.slice(0, 60);
    const buckets = useMemo(() => {
      const m = new Map();
      for (const u of units) {
        const t = bucketStart(u.started_at, step);
        if (!m.has(t)) m.set(t, { count: [0, 0, 0], durations: [] });
        const v = m.get(t),
          idx = levelNames.indexOf(u.level);
        if (idx >= 0) v.count[idx]++;
        if (u.active_s != null) v.durations.push(u.active_s);
      }
      return [...m].sort((x, y) => x[0] - y[0]);
    }, [units, step, zone]);
    const maxCount = Math.max(1, ...buckets.map(([, v]) => v.count.reduce((x, y) => x + y, 0)));
    const gs = visible.length ? Math.min(...visible.map((u) => u.started_at)) : a,
      ge = visible.length ? Math.max(...visible.map((u) => unitEnd(u, b))) : b,
      pad = Math.max(60, (ge - gs) * 0.03),
      ga = gs - pad,
      gb = Math.max(gs + 1, ge) + pad;
    const countTicks = (max) =>
      [0, 1, 2, 3].map((i) => ({ pos: i / 3, label: number((max * i) / 3, max < 10 ? 1 : 0) }));
    return h(
      'div',
      null,
      only === 'timeline' &&
        h(
          'section',
          { className: 'hm-box hm-section' + (hasSession ? ' hm-gantt-sessions' : '') },
          h('h3', null, tr('Task timeline')),
          h(
            'div',
            { className: 'hm-gantt-controls' },
            h(
              'label',
              null,
              tr('Search tasks'),
              h('input', {
                type: 'search',
                value: search,
                onChange: (e) => {
                  setSearch(e.target.value);
                  setShowAll(false);
                },
              }),
            ),
            h(
              'label',
              null,
              tr('Sort'),
              h(
                'select',
                { id: 'hm-gantt-sort', value: order, onChange: (e) => setOrder(e.target.value) },
                h('option', { value: 'recent' }, tr('Newest')),
                h('option', { value: 'long' }, tr('Longest')),
              ),
            ),
          ),
          h(
            'p',
            { className: 'hm-muted' },
            (showAll || sorted.length <= 60
              ? plural(visible.length, 'task', 'tasks')
              : tr(
                  order === 'long' ? '{0} longest tasks' : '{0} most recent tasks',
                  number(visible.length, 0),
                )) + tr(', from {0} to {1}', date(gs), date(ge)),
          ),
          h(Legend),
          h(
            'div',
            { className: 'hm-gantt-axis' },
            h('span', null, date(ga)),
            h('span', null, date((ga + gb) / 2)),
            h('span', null, date(gb)),
          ),
          ...['chat', 'subagent', 'card'].map((kind) =>
            h(
              'details',
              { key: kind, open: true },
              h(
                'summary',
                null,
                tr({ chat: 'Chat requests', subagent: 'Sub-agents', card: 'Cards' }[kind]),
              ),
              ...visible
                .filter((u) => u.kind === kind)
                .map((u, i) =>
                  h(
                    'div',
                    {
                      className: 'hm-gantt-row',
                      key: i,
                      'data-active-s': u.active_s ?? '',
                      'data-tip':
                        (u.title || tr('Task')) +
                        ' · ' +
                        (u.level ? fmtLevel(u.level) : tr('level not measured')) +
                        ' · ' +
                        tr('{0} to {1}', date(u.started_at), date(unitEnd(u, b))),
                    },
                    h(
                      'span',
                      null,
                      h(
                        'span',
                        { className: 'hm-gantt-title' },
                        (u.title || tr('Untitled task')).replace(
                          /^(?:(?:Subagent|CONTEXT):\s*)+/i,
                          '',
                        ),
                      ),
                      u.kind === 'card' && cardId(u),
                    ),
                    h(
                      'div',
                      { className: 'hm-gantt-track' },
                      h('div', {
                        className:
                          'hm-gantt-bar hm-level-' +
                          (levelNames.includes(u.level) ? u.level : 'simple'),
                        style: {
                          left: (100 * (u.started_at - ga)) / (gb - ga) + '%',
                          width: (100 * (unitEnd(u, b) - u.started_at)) / (gb - ga) + '%',
                        },
                      }),
                    ),
                    hasSession && sessionButton(u),
                  ),
                ),
            ),
          ),
          !showAll &&
            sorted.length > 60 &&
            h(
              'button',
              { type: 'button', className: 'hm-expand', onClick: () => setShowAll(true) },
              tr('Show all ({0})', number(sorted.length, 0)),
            ),
        ),
      only === 'started' &&
        h(
          'section',
          { className: 'hm-box hm-section' },
          h('h3', null, tr('Started tasks')),
          h(Legend),
          h(
            Plot,
            {
              range,
              step,
              yticks: countTicks(maxCount),
              bucketTicks: buckets.map(([t]) => t),
              onSelect,
              chartProps: { 'aria-label': tr('Started tasks by level') },
            },
            ...buckets.flatMap(([t, v], i) => {
              let bottom = 200;
              return v.count.map((n, j) => {
                const ht = (200 * n) / maxCount;
                bottom -= ht;
                return h(
                  'rect',
                  {
                    key: i + '-' + j,
                    x: slot(t, step, a, b).x,
                    y: bottom,
                    width: slot(t, step, a, b).width,
                    height: ht,
                    className: 'hm-fill-' + j,
                  },
                  h(
                    'title',
                    null,
                    tickLabel(t, step) +
                      ': ' +
                      plural(n, levelNames[j] + ' task', levelNames[j] + ' tasks') +
                      ' · ' +
                      tr('median active time') +
                      ' ' +
                      sec(median(v.durations)),
                  ),
                );
              });
            }),
            ...bands(
              range,
              step,
              buckets.map(([t, v]) => [
                t,
                [
                  tickLabel(t, step) +
                    ' · ' +
                    tr('total: ') +
                    plural(
                      v.count.reduce((x, y) => x + y, 0),
                      'task',
                      'tasks',
                    ),
                  ...v.count
                    .map((n, i) => ({ n, label: fmtLevel(levelNames[i]) }))
                    .sort((x, y) => y.n - x.n)
                    .map((o) => o.label + ': ' + o.n),
                ].join('\n'),
              ]),
              slot,
            ),
          ),
        ),
      only === 'duration' &&
        h(
          'section',
          { className: 'hm-box hm-section' },
          h('h3', null, tr('Duration and cost')),
          h(
            'p',
            { className: 'hm-muted' },
            tr(
              'Active time on a log scale · dot size: API-equivalent cost · circled: the 10 most expensive and the 10 longest',
            ),
          ),
          h(Legend),
          h(DotsChart, { units, range, step, onSelect }),
        ),
    );
  }
  function Figures({ items }) {
    return h(
      'div',
      { className: 'hm-figures' },
      ...items.map(([label, value, sub]) =>
        h(
          'div',
          { className: 'hm-figure hm-static', key: label },
          h('span', null, label),
          h('strong', null, value),
          sub && h('small', null, sub),
        ),
      ),
    );
  }
  const addCost = (a, b) => (b == null ? a : (a ?? 0) + b);
  function analyse(facts, window, filter, calendarEnd = window[1]) {
    facts = facts || { rows: [], models: [], projects: [] };
    filter = filter || {};
    const rows = (facts.rows || []).map((r) => ({
      day: r[0],
      key: dayKey(r[0]),
      hour: r[1],
      at: localTime(dayKey(r[0]), r[1]),
      model: facts.models[r[2]],
      project: facts.projects[r[3]],
      input: r[4],
      output: r[5],
      read: r[6],
      write: r[7],
      cost: r[8],
      writeCost: r[9],
      sessions: r[10],
    }));
    const matches = (r, skip) =>
      (skip === 'model' || !filter.model || r.model === filter.model) &&
      (skip === 'project' || !filter.project || r.project === filter.project) &&
      (skip === 'day' || !filter.day || r.key === filter.day);
    const inWindow = (r) =>
      r.at < window[1] && r.at + 3600 > window[0] && (!filter.day || r.key === filter.day);
    const tokens = (r) => r.input + r.output + r.read + r.write;
    const group = (skip, key) => {
      const map = new Map();
      for (const r of rows.filter((r) => matches(r, skip) && inWindow(r))) {
        const k = r[key];
        if (!map.has(k))
          map.set(k, {
            name: k,
            input: 0,
            output: 0,
            read: 0,
            write: 0,
            cost: null,
            writeCost: null,
            sessions: 0,
            series: new Map(),
          });
        const x = map.get(k);
        for (const field of ['input', 'output', 'read', 'write', 'sessions']) x[field] += r[field];
        x.cost = addCost(x.cost, r.cost);
        x.writeCost = addCost(x.writeCost, r.writeCost);
        const t = window[1] - window[0] <= 3 * 86400 || filter.day ? r.at : r.day,
          v = x.series.get(t) || [0, null];
        v[0] += tokens(r);
        v[1] = addCost(v[1], r.cost);
        x.series.set(t, v);
      }
      return [...map.values()]
        .map((x) => {
          const tokens = x.input + x.output + x.read + x.write,
            denom = x.input + x.read + x.write;
          return {
            ...x,
            tokens,
            cache_reuse: denom ? x.read / denom : null,
            cache_write_share: x.cost && x.writeCost != null ? x.writeCost / x.cost : null,
            cost_per_million: tokens && x.cost != null ? (x.cost / tokens) * 1e6 : null,
            daily: [...x.series].sort((a, b) => a[0] - b[0]).map(([t, v]) => [t, ...v]),
          };
        })
        .sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1));
    };
    const selected = rows.filter((r) => matches(r) && inWindow(r)),
      total = {
        tokens: selected.length ? selected.reduce((n, r) => n + tokens(r), 0) : null,
        cost: selected.reduce((n, r) => addCost(n, r.cost), null),
      };
    const models = group(null, 'model'),
      projectGroups = group(null, 'project'),
      projectTotal = projectGroups.reduce((n, p) => addCost(n, p.cost), null),
      projects = projectGroups.map((p) => ({
        ...p,
        share: projectTotal && p.cost != null ? p.cost / projectTotal : null,
      }));
    const calRows = rows.filter((r) => matches(r, 'day')),
      cal = new Map();
    for (const r of calRows) {
      const v = cal.get(r.key) || { tokens: 0, cost: null };
      v.tokens += tokens(r);
      v.cost = addCost(v.cost, r.cost);
      cal.set(r.key, v);
    }
    const endKey = dayKey(calendarEnd - 1),
      end = new Date(endKey + 'T12:00:00Z');
    const calendar = Array.from({ length: 371 }, (_, i) => {
      const d = new Date(end.getTime() - (370 - i) * 86400000),
        key = d.toISOString().slice(0, 10),
        value = cal.get(key);
      return {
        key,
        at: localTime(key, 12),
        tokens: value?.tokens || 0,
        cost: value?.cost ?? null,
        active: !!value,
      };
    });
    const hours = Array.from({ length: 24 }, (_, hour) => {
      const rs = selected.filter((r) => r.hour === hour);
      return {
        hour,
        tokens: rs.reduce((n, r) => n + tokens(r), 0),
        cost: rs.reduce((n, r) => addCost(n, r.cost), null),
      };
    });
    return { models, projects, projectTotal, calendar, hours, total };
  }
  // Calendar keys are civil dates; UTC here is only an arithmetic device, not the server zone.
  const shiftDay = (key, n) =>
    new Date(Date.parse(key + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  function Calendar({ days, metric, selected, period, navigate }) {
    const last = days.at(-1)?.key;
    if (!last) return null;
    const dow = (new Date(last + 'T00:00:00Z').getUTCDay() + 6) % 7,
      end = shiftDay(last, 6 - dow),
      start = shiftDay(end, -370),
      byKey = new Map(days.map((d) => [d.key, d]));
    const all = Array.from({ length: 371 }, (_, i) => {
      const key = shiftDay(start, i);
      return byKey.get(key) || { key, active: false, tokens: 0, cost: null };
    });
    const values = all
      .filter((d) => d.active && d[metric] != null && d[metric] > 0)
      .map((d) => d[metric])
      .sort((a, b) => a - b);
    const level = (d) => {
      const v = d[metric];
      if (!d.active || v == null || v <= 0 || !values.length) return 0;
      return (
        1 + [0.25, 0.5, 0.75].filter((q) => v > values[Math.floor((values.length - 1) * q)]).length
      );
    };
    const active = all.filter((d) => d.active),
      [focus, setFocus] = useState(selected || active.at(-1)?.key),
      ref = useRef(null);
    const current = dayKey(Date.now() / 1000).slice(0, 4),
      label = (d) =>
        date(localTime(d.key, 12), {
          month: 'short',
          day: 'numeric',
          ...(d.key.slice(0, 4) !== current ? { year: 'numeric' } : {}),
        }) +
        ': ' +
        money(d.cost) +
        ' · ' +
        compact(d.tokens) +
        ' tokens';
    const total = active.reduce((a, d) => addCost(a, d[metric]), null),
      busiest = active.filter((d) => d[metric] != null).sort((a, b) => b[metric] - a[metric])[0],
      show = (v) => (metric === 'cost' ? money(v) : compact(v) + ' tokens');
    const weeks = Array.from({ length: 53 }, (_, i) => all.slice(i * 7, i * 7 + 7));
    const keydown = (e, d) => {
      const delta = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      let i = all.findIndex((x) => x.key === d.key) + delta;
      while (i >= 0 && i < all.length && !all[i].active) i += delta;
      const target = all[i];
      if (target) {
        setFocus(target.key);
        [...ref.current.querySelectorAll('[data-day="' + target.key + '"]')]
          .find((n) => n.getClientRects().length)
          ?.focus();
      }
    };
    const week = (w) =>
      h(
        'div',
        { className: 'hm-cal-week', key: w[0].key },
        ...w.map((d) => {
          const inside =
              localTime(shiftDay(d.key, 1)) > period.start && localTime(d.key) < period.end,
            cls = 'hm-cal-cell hm-cal-' + level(d) + (inside ? ' hm-cal-period' : '');
          return d.active
            ? h('button', {
                type: 'button',
                key: d.key,
                className: cls,
                'data-day': d.key,
                'data-tip': label(d),
                'aria-label': label(d),
                'aria-pressed': selected === d.key,
                tabIndex: (focus || active.at(-1)?.key) === d.key ? 0 : -1,
                onFocus: () => setFocus(d.key),
                onKeyDown: (e) => keydown(e, d),
                onClick: () => navigate({ day: selected === d.key ? null : d.key, range: null }),
              })
            : h('span', { key: d.key, className: cls, 'aria-hidden': true });
        }),
      );
    const band = (ws, id) =>
      h(
        'div',
        { className: 'hm-cal-band', key: id },
        h(
          'div',
          { className: 'hm-cal-weekdays', 'aria-hidden': true },
          ...['Mon', '', 'Wed', '', 'Fri', '', ''].map((x, i) =>
            h('span', { key: i }, id === 'year' ? tr(x) : tr(x)[0] || ''),
          ),
        ),
        h(
          'div',
          { className: 'hm-cal-weeks' },
          ...ws.map((w, i) =>
            h(
              'div',
              { className: 'hm-cal-column', key: w[0].key },
              h(
                'span',
                { className: 'hm-cal-month' },
                w.some((d) => d.key.endsWith('-01'))
                  ? date(localTime(w.find((d) => d.key.endsWith('-01')).key, 12), {
                      month: 'short',
                    })
                  : '',
              ),
              week(w, i),
            ),
          ),
        ),
      );
    return h(
      'section',
      { className: 'hm-calendar', ref, 'aria-label': tr('Usage calendar') },
      h(
        'p',
        { className: 'hm-cal-summary' },
        tr('Year total: ') +
          show(total) +
          tr(' · Busiest day: ') +
          (busiest
            ? date(localTime(busiest.key, 12), { month: 'short', day: 'numeric' }) +
              ' (' +
              show(busiest[metric]) +
              ')'
            : tr('not measured')),
      ),
      h('div', { className: 'hm-cal-wide' }, band(weeks, 'year')),
      h(
        'div',
        { className: 'hm-cal-mobile' },
        ...[weeks.slice(39), weeks.slice(26, 39), weeks.slice(13, 26), weeks.slice(0, 13)].map(
          (ws, i) => band(ws, i),
        ),
      ),
      h(
        'div',
        { className: 'hm-cal-legend' },
        tr('Less'),
        ...[0, 1, 2, 3, 4].map((i) =>
          h('span', { key: i, className: 'hm-cal-swatch hm-cal-' + i, 'aria-hidden': true }),
        ),
        tr('More'),
        h('span', { className: 'hm-cal-period-key' }, tr('Outlined: selected period')),
      ),
    );
  }
  function SubagentTasks({ sessions, filter }) {
    const [showAll, setShowAll] = useState(false);
    const tasks = sessions.filter(
      (t) =>
        t.subagents > 0 &&
        fieldMatches(t.model, filter.model) &&
        (!filter.project || t.project === filter.project) &&
        (!filter.day || (t.started_at != null && dayKey(t.started_at) === filter.day)),
    );
    const visible = showAll ? tasks : tasks.slice(0, 20);
    const max = Math.max(0, ...tasks.map((t) => t.total_cost_usd || 0));
    return h(
      'div',
      null,
      h(
        'section',
        { id: 'hm-subagent-tasks', className: 'hm-box hm-section' },
        h('h3', null, tr('Cost with sub-agents')),
        h(
          'p',
          { className: 'hm-muted' },
          plural(tasks.length, 'session', 'sessions') +
            tr(' with sub-agents, ranked by total cost (own cost + sub-agents).'),
        ),
        h('p', { className: 'hm-muted' }, tr('■ Own cost　▧ Sub-agents')),
        tasks.length
          ? visible.map((t, i) =>
              h(
                'div',
                { className: 'hm-task-bar', key: t.session_id || i },
                h(
                  'div',
                  null,
                  taskLabel(t.title),
                  h(
                    'small',
                    null,
                    (t.profile || tr('not measured')) +
                      ' · ' +
                      (t.model || tr('not measured')) +
                      ' · ' +
                      plural(t.subagents, 'sub-agent', 'sub-agents'),
                  ),
                ),
                h(
                  'div',
                  { className: 'hm-task-track', 'aria-hidden': true },
                  h('span', {
                    style: {
                      width:
                        (max && t.own_cost_usd != null ? (100 * t.own_cost_usd) / max : 0) + '%',
                    },
                  }),
                  h('span', {
                    className: 'hm-task-sub',
                    style: {
                      width:
                        (max && t.subagents_cost_usd != null
                          ? (100 * t.subagents_cost_usd) / max
                          : 0) + '%',
                    },
                  }),
                ),
                h('strong', null, money(t.total_cost_usd)),
                hasSession && sessionButton(t),
              ),
            )
          : h(
              'p',
              { className: 'hm-muted' },
              tr('No session with sub-agents matches these filters.'),
            ),
        !showAll &&
          tasks.length > 20 &&
          h(
            'button',
            { type: 'button', className: 'hm-expand', onClick: () => setShowAll(true) },
            tr('Show {0}', plural(tasks.length - 20, 'more session', 'more sessions')),
          ),
        h(
          'details',
          null,
          h('summary', null, tr('See exact values')),
          h(Table, {
            head: [
              col('Session', 'session'),
              col('Profile', 'profile'),
              col('Model', 'model'),
              col('Own cost', 'own', 'num'),
              col('Sub-agents (number)', 'subagents', 'num'),
              col('Total', 'cost', 'num', { tip: tr('What these tokens would cost at API rates') }),
              ...(hasSession
                ? [col('Open session', 'sessionOpen', 'text', { sortable: false })]
                : []),
            ],
            rows: tasks.map((t) => [
              val(taskLabel(t.title), t.title),
              val(t.profile || tr('not measured'), t.profile),
              val(t.model || tr('not measured'), t.model),
              costBar(t.own_cost_usd, max),
              num(
                t.subagents_cost_usd,
                money(t.subagents_cost_usd) + ' (' + number(t.subagents, 0) + ')',
              ),
              costBar(t.total_cost_usd, max),
              ...(hasSession ? [sessionButton(t)] : []),
            ]),
          }),
        ),
      ),
    );
  }
  // Quotas: account-wide subscription windows (GET quota) and where the period's tokens went (summary.origins).
  const quotaStates = {
    ok: 'Room to spare',
    at_risk: 'At risk',
    exhausted: 'Exhausted',
    unknown: 'Not measured',
    view_only: 'View only',
  };
  const readingStates = {
    stale: 'Reading too old.',
    login: 'Sign-in needed to read it.',
    unavailable: 'Reading unavailable.',
  };
  const estimateNames = {
    linear: 'Linear trend',
    recent: 'Recent pace',
    habit: 'Usual habits',
    committed: 'Cards already engaged',
  };
  const gapReasons = {
    recent: 'use has been faster lately than over the whole window.',
    habit: 'the hours left before renewal are usually busier than those elapsed.',
    committed: 'the cards already engaged would use more than the trend so far.',
  };
  const uncertaintyText = {
    early_window: 'The window has only just started, so there is no linear trend yet.',
    no_recent_readings: 'There are not enough recent readings to measure the recent pace.',
    no_habit_history: 'There are not yet 7 days of recorded calls to know the usual habits.',
    no_call_history:
      'Recorded calls do not cover this window yet, so the cards already engaged cannot be sized.',
  };
  const originNames = {
    conversation: 'Conversations',
    notification: 'Notification wake-ups',
    card: 'Card work',
    subagent: 'Sub-agents',
    auxiliary: 'Auxiliary calls',
    scheduled: 'Scheduled runs',
    unclassified: 'Not classified',
  };
  const tokenFields = [
    ['calls', 'Calls'],
    ['input', 'Input (uncached)'],
    ['cache_read', 'Cache read'],
    ['cache_write', 'Cache write'],
    ['output', 'Output'],
  ];
  const quotaShort = (s) => s.state === 'at_risk' || s.state === 'exhausted';
  const renewal = (t) =>
    date(t, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  function quotaAnswer(subs) {
    const short = subs.filter(quotaShort);
    if (short.length)
      return (
        short
          .map((s) =>
            tr(
              '{0} is {1}{2}',
              s.name,
              tr(quotaStates[s.state]).toLocaleLowerCase(),
              s.limiting_window ? ' (' + tr(s.limiting_window) + ')' : '',
            ),
          )
          .join('; ') + '.'
      );
    const unknown = subs.filter((s) => s.state === 'unknown').map((s) => s.name);
    if (!subs.some((s) => s.state === 'ok')) return tr('No subscription is measured right now.');
    return unknown.length
      ? tr('No measured subscription is at risk. Not measured: ') + unknown.join(', ') + '.'
      : tr('Every subscription Hermes uses has room to spare.');
  }
  function windowText(w, viewOnly) {
    if (w.used_percent == null) return tr('Not measured');
    // A full window has nothing left to forecast.
    if (w.used_percent >= 100) return tr('100% used · nothing left until renewal');
    const parts = [
      tr('{0}% used', number(w.used_percent, 0)),
      w.forecast_percent == null
        ? tr('forecast not measured')
        : tr('{0}% forecast at renewal', number(w.forecast_percent, 0)),
    ];
    if (!viewOnly) {
      const m = w.margin_percent;
      if (m > 0) parts.push(tr('{0}% to spare', number(m, 0)));
      else if (m != null)
        parts.push(tr('nothing to spare') + (m < 0 ? tr(' ({0}% short)', number(-m, 0)) : ''));
    }
    return parts.join(' · ');
  }
  function QuotaWindow({ w, reserve, viewOnly }) {
    const at = (v) => Math.max(0, Math.min(100, v)) + '%';
    return h(
      'div',
      { className: 'hm-q-window', 'data-state': w.state },
      h(
        'p',
        { className: 'hm-q-window-head' },
        h('strong', null, tr(w.label)),
        w.scope && h('span', { className: 'hm-muted' }, tr('{0} model only', w.scope)),
        quotaShort(w) && h('span', { className: 'hm-q-state' }, tr(quotaStates[w.state])),
        h(
          'span',
          { className: 'hm-muted' },
          w.resets_at == null
            ? tr('Renewal time not measured')
            : tr('Renews {0}', renewal(w.resets_at)),
        ),
      ),
      h(
        'div',
        {
          className: 'hm-q-bar' + (w.used_percent == null ? ' hm-q-nodata' : ''),
          'aria-hidden': true,
        },
        w.used_percent != null &&
          h('i', { className: 'hm-q-used', style: { width: at(w.used_percent) } }),
        !viewOnly && h('i', { className: 'hm-q-reserve', style: { width: at(reserve) } }),
        w.forecast_percent != null &&
          h('i', { className: 'hm-q-forecast', style: { left: at(w.forecast_percent) } }),
      ),
      h('p', { className: 'hm-q-text' }, windowText(w, viewOnly)),
    );
  }
  function Estimates({ w }) {
    const estimates = w.estimates || {},
      linear = estimates.linear,
      basis = w.basis;
    const gap =
      w.forecast_percent == null
        ? tr('No forecast: it cannot be measured yet.')
        : basis === 'linear'
          ? tr('The forecast is the linear trend: no other measured estimate is higher.')
          : linear == null
            ? tr(
                'There is no linear trend yet: the forecast is {0}.',
                tr(estimateNames[basis]).toLocaleLowerCase(),
              )
            : w.forecast_percent === linear
              ? tr('{0} agrees with the linear trend.', tr(estimateNames[basis]))
              : tr(
                  '{0} is {1} points above the linear trend: {2}',
                  tr(estimateNames[basis]),
                  number(w.forecast_percent - linear, 0),
                  tr(gapReasons[basis]),
                );
    return h(
      'div',
      { className: 'hm-q-estimate-block' },
      h('h4', null, tr('{0}: estimated use at renewal', tr(w.label))),
      h(
        'dl',
        { className: 'hm-q-estimates' },
        ...Object.entries(estimateNames).map(([key, label]) =>
          h(
            'div',
            { key, className: basis === key ? 'hm-q-basis' : undefined },
            h('dt', null, tr(label)),
            h(
              'dd',
              null,
              estimates[key] == null ? tr('not measured') : number(estimates[key], 0) + '%',
              basis === key && h('small', null, tr('Used as forecast')),
            ),
          ),
        ),
      ),
      h('p', null, tr(gap)),
      ...(w.uncertainty || []).map((code) =>
        h('p', { key: code, className: 'hm-muted' }, tr(uncertaintyText[code] || code)),
      ),
    );
  }
  function Reserve({ subscription, onSaved }) {
    const current = subscription.reserve_percent,
      id = 'hm-q-reserve-' + subscription.id;
    const [value, setValue] = useState(String(current)),
      [busy, setBusy] = useState(false),
      [undo, setUndo] = useState(null),
      [error, setError] = useState('');
    const sending = useRef(false),
      timer = useRef(null);
    useEffect(() => setValue(String(current)), [current]);
    useEffect(() => () => clearTimeout(timer.current), []);
    async function save(percent, previous) {
      if (sending.current) return;
      sending.current = true;
      setBusy(true);
      setError('');
      setUndo(null);
      clearTimeout(timer.current);
      try {
        const next = await SDK.fetchJSON(API + 'quota/reserve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: subscription.id, percent }),
        });
        if (next?.contract !== '1') throw Error('unexpected answer');
        onSaved(next);
        if (previous != null) {
          setUndo({ previous });
          timer.current = setTimeout(() => setUndo(null), 8000);
        }
      } catch (_) {
        setError('The reserve could not be saved. Try again.');
      } finally {
        sending.current = false;
        setBusy(false);
      }
    }
    return h(
      'form',
      {
        className: 'hm-q-reserve-form',
        onSubmit: (e) => {
          e.preventDefault();
          save(Number(value), current);
        },
      },
      h('label', { htmlFor: id }, tr('Reserve kept free in each window (%)')),
      h(
        'div',
        null,
        h('input', {
          id,
          type: 'number',
          inputMode: 'numeric',
          min: 0,
          max: 100,
          step: 1,
          required: true,
          value,
          onChange: (e) => setValue(e.target.value),
        }),
        h('button', { type: 'submit', 'aria-disabled': busy }, busy ? tr('Saving…') : tr('Save')),
        h('span', { role: 'status' }, undo ? tr('Saved.') : ''),
        undo &&
          h('button', { type: 'button', onClick: () => save(undo.previous, null) }, tr('Undo')),
      ),
      error && h('p', { role: 'alert', className: 'hm-dialog-error' }, tr(error)),
    );
  }
  function Origins({ rows }) {
    const [shown, setShown] = useState({});
    const add = (into, row) => {
      for (const [field] of tokenFields) into[field] = (into[field] || 0) + (row[field] || 0);
      return into;
    };
    const weight = (x) => x.input + x.output + x.cache_write,
      heaviest = (a, b) => weight(b[1]) - weight(a[1]);
    const groups = new Map();
    for (const row of rows) {
      let g = groups.get(row.origin);
      if (!g) {
        g = { total: {}, models: new Map() };
        groups.set(row.origin, g);
      }
      add(g.total, row);
      g.models.set(row.model, add(g.models.get(row.model) || {}, row));
    }
    if (!groups.size)
      return h('p', { className: 'hm-muted' }, tr('No calls recorded in this period.'));
    const line = (key, className, head, name, x) =>
      h(
        'tr',
        { key, className },
        h('td', { 'data-label': head }, name),
        ...tokenFields.map(([field, label]) =>
          h(
            'td',
            { key: field, 'data-label': tr(label), className: 'hm-number' },
            field === 'calls' ? number(x[field], 0) : compact(x[field]),
          ),
        ),
      );
    return h(
      'table',
      { className: 'hm-table hm-q-origins' },
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, tr('Source')),
          ...tokenFields.map(([field, label]) =>
            h('th', { key: field, scope: 'col', className: 'hm-number' }, tr(label)),
          ),
        ),
      ),
      ...[...groups]
        .sort((a, b) => weight(b[1].total) - weight(a[1].total))
        .map(([origin, g]) => {
          const models = [...g.models].sort(heaviest),
            isShown = !!shown[origin];
          const name = h(
            'button',
            {
              type: 'button',
              className: 'hm-q-source',
              'aria-expanded': isShown,
              onClick: () => setShown({ ...shown, [origin]: !isShown }),
            },
            h('span', null, tr(originNames[origin] || origin)),
            h(
              'small',
              null,
              (models[0][0] || tr('not measured')) +
                (models.length > 1 ? ' +' + (models.length - 1) : ''),
            ),
          );
          return h(
            'tbody',
            { key: origin },
            line('total', 'hm-q-origin', 'Source', name, g.total),
            ...(isShown
              ? models.map(([model, x]) =>
                  line('m-' + model, 'hm-q-model', 'Model', model || tr('not measured'), x),
                )
              : []),
          );
        }),
    );
  }
  function Quotas({ quota, summary, summaryError, days, open, navigate, onSaved }) {
    const period = days === 1 ? tr('24 hours') : tr('{0} days', days);
    const breakdown = (providers) => {
      if (!summary?.origins)
        return h(
          'p',
          { className: 'hm-muted', role: 'status' },
          tr(
            summaryError
              ? 'The token breakdown is unavailable.'
              : 'Calculating the token breakdown…',
          ),
        );
      return h(
        'div',
        { className: summary.period?.days !== days ? 'hm-stale' : undefined },
        h(Origins, {
          rows: providers
            ? summary.origins.filter((r) => providers.includes(r.provider))
            : summary.origins,
        }),
      );
    };
    const card = (s) => {
      const viewOnly = s.state === 'view_only',
        isOpen = open === s.id,
        detail = 'hm-q-detail-' + s.id,
        windows = s.windows || [];
      return h(
        'article',
        { key: s.id, className: 'hm-q-card', 'data-state': s.state, 'data-sub': s.id },
        // The button inside is the keyboard way in; its click bubbles to this handler.
        h(
          'div',
          { className: 'hm-q-summary', onClick: () => navigate({ sub: isOpen ? null : s.id }) },
          h(
            'h3',
            null,
            h(
              'button',
              {
                type: 'button',
                className: 'hm-q-head',
                'aria-expanded': isOpen,
                'aria-controls': isOpen ? detail : undefined,
              },
              h('strong', null, s.name),
              h('span', { className: 'hm-q-state' }, tr(quotaStates[s.state] || s.state)),
              s.limiting_window &&
                h('span', { className: 'hm-muted' }, tr('Limited by {0}', tr(s.limiting_window))),
              h('span', { className: 'hm-q-toggle' }, isOpen ? tr('Hide details') : tr('Details')),
            ),
          ),
          viewOnly &&
            h(
              'p',
              { className: 'hm-q-note' },
              tr('Hermes does not use it: never counted as spare.'),
            ),
          s.status !== 'ok' &&
            h('p', { className: 'hm-q-note' }, tr(readingStates[s.status] || s.status)),
          windows.length
            ? windows.map((w) =>
                h(QuotaWindow, { key: w.label, w, reserve: s.reserve_percent, viewOnly }),
              )
            : h('p', { className: 'hm-q-text' }, tr('Not measured')),
        ),
        isOpen &&
          h(
            'div',
            { id: detail, className: 'hm-q-detail' },
            ...windows.map((w) => h(Estimates, { key: w.label, w })),
            !viewOnly && h(Reserve, { subscription: s, onSaved }),
            h('h4', null, tr('What used it in this period')),
            h('p', { className: 'hm-muted' }, tr('Last {0}, all projects.', period)),
            s.hermes_providers?.length
              ? breakdown(s.hermes_providers)
              : h(
                  'p',
                  { className: 'hm-muted' },
                  tr('Hermes records no calls for this subscription.'),
                ),
          ),
      );
    };
    const subs = quota.subscriptions || [];
    return h(
      'div',
      null,
      h(
        'p',
        { className: 'hm-muted' },
        tr(
          'Quotas are account-wide: the project filter does not apply. The period only changes the token breakdown.',
        ),
      ),
      quota.configured &&
        h(
          'p',
          { className: 'hm-muted' },
          quota.collected_at == null
            ? tr('No reading yet.')
            : quota.fresh
              ? tr('Read {0}.', renewal(quota.collected_at))
              : tr(
                  'Reading too old (read {0}): nothing is counted as spare.',
                  renewal(quota.collected_at),
                ),
        ),
      ...(quota.errors || []).map((text, i) =>
        h('p', { key: i, role: 'note', className: 'hm-q-note' }, warning(text)),
      ),
      !quota.configured
        ? h(
            Empty,
            null,
            tr(
              'Quotas are not set up: set the plugin setting quota_file to a JSON file of subscription readings, in the format given in docs/quota-signal.md.',
            ),
          )
        : !subs.length
          ? h(Empty, null, tr('No subscription in the reading.'))
          : h(
              SDK.React.Fragment,
              null,
              h(
                'p',
                { className: 'hm-muted hm-q-key' },
                tr(
                  'In each bar: filled is used, the line is the forecast at renewal, hatching is the reserve.',
                ),
              ),
              h('div', { className: 'hm-q-list' }, ...subs.map(card)),
            ),
      h(
        'details',
        { className: 'hm-q-all' },
        h('summary', null, tr('All providers: what used tokens in the last {0}', period)),
        breakdown(null),
      ),
    );
  }
  // Context: what a new conversation reads before its first answer (GET context).
  const contextTypes = {
    card: 'Card',
    chat: 'Chat',
    subagent: 'Sub-agent',
    scheduled: 'Scheduled job',
    oneshot: 'One-shot',
  };
  const causeName = (c) =>
    ({
      skill: () => tr('Skill: {0}', c.label),
      catalog: () => tr('Skill catalog'),
      memory: () => tr('Memory and user profile'),
      file: () => tr('File: {0}', c.label),
      instructions: () => tr('Hermes instructions'),
      tools: () => tr('Hermes and plugin tools'),
      mcp: () => tr('MCP server: {0}', c.label),
      plugin: () => tr('Plugin: {0}', c.label),
      message: () => tr('First request'),
      injected: () => tr('Added to the first request'),
    })[c.kind]?.() || c.label;
  const signed = (v) =>
    v == null ? tr('not measured') : (v < 0 ? '−' : '') + compact(Math.abs(v));
  const cachedText = (v) => pct(v == null ? null : v * 100);
  function contextAnswer(agents) {
    const known = agents.filter((a) => a.average != null);
    if (!known.length) return '';
    const low = compact(Math.min(...known.map((a) => a.average))),
      high = compact(Math.max(...known.map((a) => a.average)));
    const who = known.length === 1 ? tr('of {0} ', known[0].profile) : '';
    return low === high
      ? tr('Before the first answer, a new conversation {0}reads about {1} tokens.', who, low)
      : tr(
          'Before the first answer, a new conversation {0}reads from {1} to {2} tokens, depending on the profile.',
          who,
          low,
          high,
        );
  }
  function ContextChange({ change: c }) {
    const text = c && delta(c.current, c.previous);
    if (!text) return tr('not measured');
    const tip =
      tr(
        '{0} conversations, median start: {1} tokens in the last 24 h ({2}), {3} in the 7 days before ({4}).',
        tr(contextTypes[c.type] || c.type),
        compact(c.current),
        plural(c.sessions, 'conversation', 'conversations'),
        compact(c.previous),
        number(c.previous_sessions, 0),
      ) +
      (c.cause
        ? tr(' Biggest increase: {0} (≈ +{1} tokens).', causeName(c.cause), compact(c.cause.tokens))
        : '');
    return h(
      'span',
      {
        className: 'hm-ctx-change' + (c.rise ? ' hm-ctx-rise' : ''),
        tabIndex: 0,
        'data-tip': tip,
        'aria-label': (c.rise ? tr('Rise: ') : '') + text + '. ' + tip,
      },
      c.rise && h(Icon, { name: 'alert' }),
      text,
    );
  }
  function contextAction(cause, profile) {
    if (!desktop || typeof host?.navigate !== 'function') return null;
    const agent = '&agentProfile=' + encodeURIComponent(profile);
    const to = {
      skill: ['Open skills', 'skills'],
      catalog: ['Open skills', 'skills'],
      mcp: ['Open server', 'connectors&server=' + encodeURIComponent(cause.label)],
      tools: ['Open toolsets', 'toolsets'],
      plugin: ['Open plugins', 'plugins'],
    }[cause.kind];
    return (
      to &&
      h(
        'button',
        {
          type: 'button',
          className: 'hm-ctx-action',
          onClick: () => host.navigate('/capabilities?tab=' + to[1] + agent),
        },
        tr(to[0]),
      )
    );
  }
  function Causes({ type, profile }) {
    const causes = [...(type.causes || [])].sort((a, b) => b.tokens - a.tokens),
      max = Math.max(0, ...causes.map((c) => c.tokens));
    const row = (key, name, tokens, text, bar, actions, className) =>
      h(
        'li',
        { key, className },
        h('span', { className: 'hm-ctx-name' }, name),
        h('span', { className: 'hm-ctx-bar' }, bar),
        h('strong', null, text),
        h(
          'span',
          { className: 'hm-ctx-share' },
          type.average && tokens != null
            ? (tokens < 0 ? '−' : '') + pct((100 * Math.abs(tokens)) / type.average)
            : tr('not measured'),
        ),
        h('span', { className: 'hm-ctx-actions' }, actions),
      );
    return h(
      'ul',
      { className: 'hm-ctx-causes', 'aria-label': tr('What fills the start of a conversation') },
      ...causes.map((c) =>
        row(c.key, causeName(c), c.tokens, '≈ ' + compact(c.tokens), meter(c.tokens, max), [
          contextAction(c, profile),
          c.path &&
            h(CopyButton, {
              key: 'copy',
              value: c.path,
              text: tr('Copy path'),
              tip: c.path,
              label: tr('Copy path {0}', c.path),
              className: 'hm-ctx-action',
            }),
        ]),
      ),
      type.average != null &&
        row(
          'rest',
          tr('Not attributed'),
          type.unattributed,
          signed(type.unattributed),
          null,
          null,
          'hm-ctx-rest',
        ),
      row(
        'total',
        tr('Total measured'),
        type.average,
        compact(type.average),
        null,
        null,
        'hm-ctx-total',
      ),
    );
  }
  function thresholdText(profile, t) {
    if (t?.enabled === false) return tr('Automatic compaction is off for {0}.', profile);
    const at = [
      t?.percent != null && tr('{0}% of the model window', number(t.percent, 0)),
      t?.tokens != null && tr('{0} tokens', compact(t.tokens)),
    ].filter(Boolean);
    return at.length
      ? tr(
          '{0} compacts a conversation at {1}{2}',
          profile,
          at.join(tr(' or ')),
          at.length > 1 ? tr(', whichever comes first.') : '.',
        )
      : tr('The compaction threshold of {0} is not measured.', profile);
  }
  function ContextView({ data, address, navigate }) {
    const agents = data.agents || [];
    if (data.since == null || !agents.length)
      return h(Empty, null, tr('No conversation start recorded in this period.'));
    const agent = agents.find((a) => a.profile === address.sub) || agents[0],
      types = agent.types || [],
      type = types.find((t) => t.type === address.view) || types[0];
    const cards = (data.compactions?.cards || []).filter((c) => c.profile === agent.profile),
      talks = (data.compactions?.conversations || []).filter((c) => c.profile === agent.profile);
    const count = (v) => num(v, number(v, 0)),
      tokens = (v) => num(v, compact(v)),
      cached = (v) => num(v, cachedText(v)),
      main = { main: true };
    return h(
      'div',
      { className: 'hm-ctx' },
      h(
        'p',
        { className: 'hm-muted' },
        tr('All projects: the project filter does not apply here.'),
      ),
      data.since > data.period?.start &&
        h('p', { className: 'hm-muted' }, tr('Starts are measured since {0}.', date(data.since))),
      h(Table, {
        head: [
          col('Profile', 'profile'),
          col('Start size', 'start', 'num', main),
          col('Last 24 h vs previous 7 days', 'change', 'num'),
          col('Re-read from cache', 'cached', 'num'),
          col('Conversations', 'sessions', 'num'),
          col('Compactions', 'compactions', 'num'),
        ],
        rows: agents.map((a) => [
          val(
            h(
              'button',
              {
                type: 'button',
                'aria-pressed': a === agent,
                onClick: () => navigate({ sub: a.profile, view: null }),
              },
              a.profile,
            ),
            a.profile,
          ),
          tokens(a.average),
          val(h(ContextChange, { change: a.change }), a.change?.percent),
          cached(a.cached_share),
          count(a.sessions),
          count(a.compactions),
        ]),
      }),
      h(
        'section',
        { className: 'hm-section' },
        h('h3', null, tr('What fills a new conversation of {0}', agent.profile)),
        types.length > 1 &&
          h(
            'div',
            { className: 'hm-subviews', role: 'group', 'aria-label': tr('Type of conversation') },
            ...types.map((t) =>
              h(
                'button',
                {
                  key: t.type,
                  type: 'button',
                  'aria-pressed': t === type,
                  onClick: () => navigate({ sub: agent.profile, view: t.type }),
                },
                tr(contextTypes[t.type] || t.type),
              ),
            ),
          ),
        type
          ? h(
              SDK.React.Fragment,
              null,
              h(
                'p',
                { className: 'hm-muted' },
                tr(contextTypes[type.type] || type.type) +
                  ': ' +
                  plural(type.sessions, 'conversation', 'conversations') +
                  ', ' +
                  (type.average == null
                    ? tr('start size not measured.')
                    : tr('{0} tokens at the start on average.', compact(type.average))),
              ),
              h(Causes, { type, profile: agent.profile }),
              h(
                'p',
                { className: 'hm-muted' },
                tr(
                  'Estimates count about 4 characters per token. Models that cut text into more tokens (Claude) show a larger not-attributed part, which also holds what the provider adds.',
                ),
              ),
              h(
                'details',
                null,
                h('summary', null, tr('By day')),
                h(Table, {
                  key: agent.profile + type.type,
                  head: [
                    col('Day', 'day', 'text', main),
                    col('Conversations', 'sessions', 'num'),
                    col('Start size', 'start', 'num'),
                    col('Re-read from cache', 'cached', 'num'),
                  ],
                  rows: (type.days || []).map((d) => [
                    val(date(localTime(d.day, 12), { day: 'numeric', month: 'short' }), d.day),
                    count(d.sessions),
                    tokens(d.average),
                    cached(d.cached_share),
                  ]),
                }),
              ),
            )
          : h('p', { className: 'hm-muted' }, tr('No conversation start recorded in this period.')),
      ),
      h(
        'section',
        { className: 'hm-section' },
        h('h3', null, tr('Compactions')),
        h('p', null, thresholdText(agent.profile, agent.threshold)),
        !cards.length &&
          !talks.length &&
          h(Empty, null, tr('No compaction recorded for {0} in this period.', agent.profile)),
        (cards.length > 0 || talks.length > 0) &&
          h(
            'details',
            { key: agent.profile },
            h('summary', null, tr('Which cards and conversations')),
            cards.length > 0 &&
              h(
                SDK.React.Fragment,
                null,
                h('h4', null, tr('By card')),
                h(Table, {
                  key: agent.profile + 'cards',
                  head: [
                    col('Card', 'card'),
                    col('Card ID', 'id'),
                    col('Compactions', 'count', 'num', main),
                    col('Conversations', 'sessions', 'num'),
                  ],
                  rows: cards.map((c) => [
                    val(taskLabel(c.title), c.title),
                    val(h(CopyButton, { value: c.card_id }), c.card_id),
                    count(c.count),
                    count(c.sessions),
                  ]),
                }),
              ),
            talks.length > 0 &&
              h(
                SDK.React.Fragment,
                null,
                h('h4', null, tr('By conversation')),
                h(Table, {
                  key: agent.profile + 'talks',
                  head: [
                    col('Conversation', 'title'),
                    col('Type', 'type'),
                    col('Compactions', 'count', 'num', main),
                    ...(hasSession
                      ? [col('Open session', 'sessionOpen', 'text', { sortable: false })]
                      : []),
                  ],
                  rows: talks.map((c) => [
                    val(taskLabel(c.title), c.title),
                    val(tr(contextTypes[c.type] || c.type)),
                    count(c.count),
                    ...(hasSession ? [sessionButton(c)] : []),
                  ]),
                }),
              ),
          ),
      ),
    );
  }
  function contextHow(alert) {
    return (
      tr(
        'Start size is the tokens of the first model call of each new conversation, as recorded by Usage since installation. Causes are estimated from the prompt and tool list Hermes stored. The change compares the median of the last 24 h with the median of the 7 days before, from {0}, for cards and chats only: each scheduled job, one-shot and sub-agent has its own prompt.',
        plural(alert?.min_sessions ?? 5, 'conversation', 'conversations'),
      ) +
      (alert?.enabled
        ? tr(' A rise of {0}% or more creates one Kanban card.', number(alert.percent, 0))
        : '')
    );
  }
  const title = () =>
    h(
      'h1',
      null,
      'Usage',
      h('span', { className: 'hm-version', 'data-hm-version': VERSION }, 'v' + VERSION),
    );
  function RackSkeleton() {
    const ref = useRef(null);
    useEffect(() => {
      const runs = [...ref.current.querySelectorAll('.hm-glint')].map((n, i) =>
        animate(
          n,
          { transform: ['translateX(-110%)', 'translateX(260%)'] },
          { duration: 2.4, delay: i * 0.12, repeat: Infinity, ease: 'linear' },
        ),
      );
      return () =>
        runs.forEach((a) => {
          a?.cancel();
        });
    }, []);
    return h(
      'div',
      { ref, className: 'hm-rack-skeleton', 'aria-hidden': true },
      ...[80, 55, 72, 48].map((w, i) =>
        h(
          'i',
          { key: i, className: 'hm-sk', style: { width: w + '%', height: 12 } },
          h('b', { className: 'hm-glint' }),
        ),
      ),
    );
  }
  function Rack({ data, pending, selected, navigate, mobile }) {
    const [query, setQuery] = useState(''),
      [expanded, setExpanded] = useState(false),
      input = useRef(null);
    // Both racks are in the page: take the field the panel's width leaves visible, whichever rack is asked.
    const focusSearch = () => {
      for (const field of input.current?.closest('.hm-root').querySelectorAll('.hm-rack input') ||
        []) {
        const fold = field.closest('.hm-mobile-project');
        if (!(fold || field).getClientRects().length) continue;
        if (fold) fold.open = true;
        field.focus();
        field.select();
        return;
      }
    };
    useEffect(() => {
      if (
        desktop &&
        typeof pluginContext?.register === 'function' &&
        typeof sdk !== 'undefined' &&
        sdk.KEYBINDS_AREA
      ) {
        return pluginContext.register({
          id: 'search',
          area: sdk.KEYBINDS_AREA,
          order: -1,
          data: {
            id: 'hermes-metrics.search',
            category: 'view',
            defaults: ['mod+alt+k'],
            label: 'Search a project (Usage)',
            run: focusSearch,
          },
        });
      }
      const key = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey && e.code === 'KeyK') {
          e.preventDefault();
          focusSearch();
        }
      };
      window.addEventListener('keydown', key, true);
      return () => window.removeEventListener('keydown', key, true);
    }, []);
    const norm = (s) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('en');
    const all = data?.projects || [],
      matches = all.filter((p) => norm(p.name).includes(norm(query.trim()))),
      active = (p) => !!(p.tasks || p.tokens || p.cost_usd);
    const groups = [
      matches.filter((p) => p.hermes_project && active(p)),
      matches.filter((p) => !p.hermes_project && active(p)),
      matches.filter((p) => !active(p)),
    ];
    let used = 0;
    const limit = expanded || query ? Infinity : 5;
    const strip = (p) => {
      const i = used++;
      return h(
        'button',
        {
          key: p.name,
          type: 'button',
          className: 'hm-strip' + (i >= limit ? ' hm-mobile-hidden' : ''),
          title: p.name,
          'aria-current': selected === p.name ? 'page' : undefined,
          onClick: () => navigate({ project: p.name }),
        },
        h('strong', null, p.name),
        h('b', null, money(p.cost_usd)),
        counts(p.levels),
      );
    };
    const counts = (l) =>
      h(
        'span',
        {
          className: 'hm-level-counts',
          'aria-label': levelNames
            .map((level) => number(l?.[level], 0) + ' ' + fmtLevel(level).toLocaleLowerCase())
            .join(', '),
        },
        ...levelNames.map((level) =>
          h(
            'span',
            {
              key: level,
              className: l?.[level] === 0 ? 'hm-zero' : undefined,
              'aria-hidden': true,
            },
            h(Level, { level }),
            h(
              'b',
              null,
              l?.[level] == null ? '–' : l[level] < 10000 ? number(l[level], 0) : compact(l[level]),
            ),
          ),
        ),
      );
    const mac =
      typeof navigator !== 'undefined' &&
      /Mac/i.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));
    const total = data?.levels_total;
    return h(
      'nav',
      { className: 'hm-rack', 'aria-label': tr('Projects') },
      !mobile && title(),
      h(
        'label',
        { className: 'hm-rack-search' },
        h(Icon, { name: 'search' }),
        h('input', {
          ref: input,
          type: 'search',
          placeholder: tr('Project…'),
          'aria-label': tr('Search a project'),
          value: query,
          onChange: (e) => setQuery(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter' && matches.length) {
              e.preventDefault();
              navigate({ project: groups.flat()[0].name });
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              if (query) setQuery('');
              else input.current?.blur();
            }
          },
        }),
        h('kbd', null, mac ? '⌥⌘K' : 'Ctrl+Alt+K'),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'hm-strip hm-rack-home',
          'aria-current': !selected ? 'page' : undefined,
          onClick: () => navigate({ project: null }),
        },
        h('strong', null, tr('Overview')),
        h('b', null, pending ? tr('Calculating…') : money(data?.overview?.cost_usd)),
        !pending && total
          ? h(
              'span',
              { className: 'hm-rack-figures' },
              ...levelNames.map((level) =>
                h(
                  'span',
                  { key: level },
                  h(
                    'b',
                    null,
                    total[level] == null
                      ? '–'
                      : total[level] < 10000
                        ? number(total[level], 0)
                        : compact(total[level]),
                  ),
                  h(Level, { level, text: true }),
                ),
              ),
            )
          : null,
      ),
      pending
        ? h('div', null, h('p', { role: 'status' }, tr('Calculating…')), h(RackSkeleton))
        : null,
      !pending && Array.isArray(data?.projects) && !matches.length
        ? h('p', null, query ? tr('No project matches.') : tr('No project yet.'))
        : null,
      h(
        'div',
        { className: 'hm-rack-groups' },
        groups[0].length ? h('div', { className: 'hm-rack-title' }, tr('Projects')) : null,
        ...groups[0].map(strip),
        ...groups
          .slice(1)
          .map((g, i) =>
            g.length
              ? h(
                  'details',
                  { key: i, open: query ? true : undefined },
                  h(
                    'summary',
                    { className: 'hm-rack-title' },
                    (i ? tr('No activity in this period') : tr('Other folders')) +
                      ' (' +
                      g.length +
                      ')',
                  ),
                  ...g.map(strip),
                )
              : null,
          ),
      ),
      !expanded && matches.length > 5 && !query
        ? h(
            'button',
            { type: 'button', className: 'hm-rack-more', onClick: () => setExpanded(true) },
            tr('Show all {0} projects', number(matches.length, 0)),
          )
        : null,
    );
  }
  // Pilotage's request form (text, images, microphone); nothing shows unless Pilotage is installed with requests on.
  function RequestSlot() {
    const [, redraw] = useState(0);
    useEffect(() => {
      const ready = () => redraw((n) => n + 1);
      window.addEventListener('pilotage-request', ready);
      return () => window.removeEventListener('pilotage-request', ready);
    }, []);
    return window.PilotageRequest ? h(window.PilotageRequest, { project: 'hermes-metrics' }) : null;
  }
  function Page() {
    const [, setLocaleVersion] = useState(0);
    useEffect(() => pluginContext?.i18n?.onLocaleChange(() => setLocaleVersion((n) => n + 1)), []);
    const [address, setAddress] = useState(readAddress);
    const [summary, setSummary] = useState(null);
    const [insights, setInsights] = useState(null);
    const [quota, setQuota] = useState(null);
    const [context, setContext] = useState(null);
    const [errors, setErrors] = useState({});
    const [outdated, setOutdated] = useState(false);
    const [busy, setBusy] = useState(true);
    const [retry, setRetry] = useState(0);
    const tipRef = useRef(null),
      rootRef = useRef(null);
    // Match the visible host pane, not the browser window (Desktop has its own scroller).
    useEffect(() => {
      const root = rootRef.current;
      if (!root) return;
      let pane = root.parentElement;
      while (pane && !/(auto|scroll)/.test(getComputedStyle(pane).overflowY))
        pane = pane.parentElement;
      const fit = () =>
        root.style.setProperty(
          '--hm-pane-h',
          (pane || document.documentElement).clientHeight + 'px',
        );
      fit();
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
      if (pane) observer?.observe(pane);
      window.addEventListener('resize', fit);
      return () => {
        observer?.disconnect();
        window.removeEventListener('resize', fit);
      };
    }, []);
    function showTip(e) {
      const target = e.target.closest?.('[data-tip],[title]');
      const tip = tipRef.current;
      if (!target || !tip) return;
      const text = target.getAttribute('data-tip') || target.getAttribute('title');
      if (!text) return;
      const rect = target.getBoundingClientRect();
      tip.textContent = text;
      tip.hidden = false;
      placeTip(tip, e.clientX || rect.left, e.clientY || rect.bottom);
    }
    function hideTip() {
      if (tipRef.current) tipRef.current.hidden = true;
    }
    const [zoomHistory, setZoomHistory] = useState([]);
    const [zoomForward, setZoomForward] = useState([]);
    useEffect(() => {
      const update = () => {
        setAddress(readAddress());
        setZoomHistory(history.state?.hmZoom?.back || []);
        setZoomForward(history.state?.hmZoom?.forward || []);
      };
      window.addEventListener('popstate', update);
      window.addEventListener('hashchange', update);
      return () => {
        window.removeEventListener('popstate', update);
        window.removeEventListener('hashchange', update);
      };
    }, []);
    const blank = {
      summary: (d) => d.overview?.tasks == null,
      insights: (d) => !d.facts?.rows?.length,
      context: (d) => !d.agents?.length,
    };
    useEffect(() => {
      let live = true,
        remaining = 4;
      const timers = [];
      setBusy(true);
      setErrors({});
      // A server still running the previous version of the plugin: say so and stop asking.
      const stop = () => {
        live = false;
        timers.forEach(clearTimeout);
        setOutdated(true);
      };
      const load = async (name, setter, initial = true) => {
        try {
          const result = await SDK.fetchJSON(API + name + '?days=' + address.days);
          if (!live) return;
          if (result?.contract !== '1') return stop();
          setter(result);
          setErrors((old) => ({ ...old, [name]: null }));
          if (
            result.warming ||
            (name === 'insights' &&
              result.leads?.some((p) => !p.fr?.text || (p.action && !p.fr?.action)))
          )
            timers.push(
              setTimeout(
                () => load(name, setter, false),
                result.warming && blank[name](result) ? 1000 : 5000,
              ),
            );
        } catch (e) {
          if (!live) return;
          const message = String(e?.message || 'Could not read the data.');
          // Only the newest route may be missing: its tab says so, the rest of the page works.
          if (isMissing(e)) return name === 'context' ? setter({ restart: true }) : stop();
          setter(null);
          setErrors((old) => ({ ...old, [name]: message }));
        } finally {
          if (live && initial && --remaining === 0) setBusy(false);
        }
      };
      load('summary', setSummary);
      load('insights', setInsights);
      load('quota', setQuota);
      load('context', setContext);
      return () => {
        live = false;
        timers.forEach(clearTimeout);
      };
    }, [address.days, retry]);
    function navigate(next, back = zoomHistory, forward = zoomForward) {
      const value = { ...address, ...next };
      if (value.days !== address.days) {
        value.range = null;
        // biome-ignore lint/suspicious/noPrototypeBuiltins: Preserve support for hosts without Object.hasOwn.
        if (!Object.prototype.hasOwnProperty.call(next, 'day')) value.day = null;
        back = [];
        forward = [];
        setZoomHistory([]);
        setZoomForward([]);
      }
      setAddress(value);
      writeAddress(value, { back, forward });
    }
    function selectRange(range) {
      const back = [...zoomHistory, address.range];
      setZoomHistory(back);
      setZoomForward([]);
      navigate({ range, day: null }, back, []);
    }
    function moveZoom(backwards) {
      if (backwards) {
        const back = zoomHistory.slice(0, -1),
          forward = [...zoomForward, address.range];
        setZoomHistory(back);
        setZoomForward(forward);
        navigate({ range: zoomHistory.at(-1), day: null }, back, forward);
      } else {
        const back = [...zoomHistory, address.range],
          forward = zoomForward.slice(0, -1);
        setZoomHistory(back);
        setZoomForward(forward);
        navigate({ range: zoomForward.at(-1), day: null }, back, forward);
      }
    }
    setZone(summary?.timezone || insights?.timezone || context?.timezone);
    const counted = summary?.profiles || insights?.profiles;
    const sources = { summary, insights, quota, context };
    const pending = (name) =>
      !errors[name] && (!sources[name] || (sources[name].warming && blank[name](sources[name])));
    const shownSources =
      address.tab === 'context' ? [summary, insights, context] : [summary, insights];
    const failures = [...new Set(shownSources.map((d) => d?.failure).filter(Boolean))];
    const notes = [...new Set(shownSources.flatMap((d) => d?.errors || []))].filter(
      (e) => !failures.includes(e),
    );
    const units = useMemo(() => unpack(summary?.task_columns, summary?.tasks), [summary]);
    const period = summary?.period || insights?.period || { start: 0, end: 1 };
    const range = address.range
      ? [Math.max(period.start, address.range[0]), Math.min(period.end, address.range[1])]
      : [period.start, period.end];
    if (range[0] >= range[1]) {
      range[0] = period.start;
      range[1] = period.end;
    }
    if (address.day) {
      const next = shiftDay(address.day, 1);
      range[0] = localTime(address.day);
      range[1] = localTime(next);
    }
    const scope = units.filter(
      (u) =>
        (!address.project || u.project === address.project) &&
        u.started_at >= range[0] &&
        u.started_at < range[1] &&
        (!address.day || dayKey(u.started_at) === address.day),
    );
    const modelMatches = (actual, wanted) =>
      !wanted || actual === wanted || (actual || '').toLowerCase().includes(wanted.toLowerCase());
    const filtered = scope.filter(
      (u) =>
        (address.model === unmeasured ? !u.model : modelMatches(u.model, address.model)) &&
        fieldMatches(u.level, address.level) &&
        (!address.type || u.kind === address.type) &&
        (!address.q ||
          shortTitle(u).toLocaleLowerCase('en').includes(address.q.toLocaleLowerCase('en'))),
    );
    const sorted = filtered;
    const total = (list, key) =>
      list.some((u) => u[key] != null) ? list.reduce((n, u) => n + (u[key] ?? 0), 0) : null;
    const cost = total(filtered, 'cost_usd');
    const analysis = analyse(insights?.facts, range, address, period.end);
    const oldAnalysis = analyse(insights?.facts, [range[0] - (range[1] - range[0]), range[0]], {
      project: address.project,
      model: address.model,
    });
    const groupMetrics = (a) => {
      const input = a.models.reduce((n, m) => n + m.input, 0),
        read = a.models.reduce((n, m) => n + m.read, 0),
        write = a.models.reduce((n, m) => n + m.write, 0);
      return {
        cost: a.total.cost,
        tokens: a.total.tokens,
        cpm: a.total.tokens && a.total.cost != null ? (a.total.cost / a.total.tokens) * 1e6 : null,
        reuse: input + read + write ? (100 * read) / (input + read + write) : null,
      };
    };
    const now = groupMetrics(analysis),
      before = groupMetrics(oldAnalysis);
    const subviews = {
      costs: [
        ['models', tr('By model')],
        ['projects', tr('By project')],
        ['calendar', tr('Calendar')],
        ['hours', tr('Hours')],
      ],
      tasks: [
        ['list', 'List'],
        ['subagents', 'With sub-agents'],
        ['timeline', 'Timeline'],
        ['duration', 'Duration and cost'],
        ['started', 'Started tasks'],
        ['profiles', 'By profile'],
      ],
    };
    const options = subviews[address.tab] || [];
    const view = options.some((v) => v[0] === address.view) ? address.view : options[0]?.[0];
    // Task filters are only shown in Tasks: leaving a view drops them, otherwise they would filter silently.
    const changeTab = (tab) =>
      navigate({ tab, sub: null, view: null, model: null, level: null, type: null, q: '' });
    const taskFilter = (f) =>
      navigate({
        tab: 'tasks',
        view: 'list',
        model: f.model || null,
        project: f.project || null,
        level: f.level || null,
        type: f.kind || null,
        q: '',
        sort: 'cost',
        dir: 'desc',
      });
    const question = Object.fromEntries(
      tabs.map(([id]) => {
        const key = 'question' + id[0].toUpperCase() + id.slice(1);
        return [id, pluginContext?.i18n?.t(key) || locales.en[key]];
      }),
    );
    const controls = options.length
      ? h(
          'div',
          { className: 'hm-subviews', role: 'group', 'aria-label': tr('Choose a view') },
          ...options.map(([id, label]) =>
            h(
              'button',
              {
                key: id,
                type: 'button',
                'aria-pressed': view === id,
                onClick: () => navigate({ view: id }),
              },
              tr(label),
            ),
          ),
        )
      : null;
    const leads = insights?.leads || [],
      savings = leads.filter((p) => Number.isFinite(p.gain_usd) && p.gain_usd > 0),
      observations = leads.filter((p) => !Number.isFinite(p.gain_usd) || p.gain_usd <= 0);
    let answer = '',
      content = null;
    if (address.tab === 'quotas') {
      if (quota) {
        answer =
          quota.configured && quota.subscriptions?.length ? quotaAnswer(quota.subscriptions) : '';
        content = h(Quotas, {
          quota,
          summary: pending('summary') ? null : summary,
          summaryError: errors.summary,
          days: address.days,
          open: address.sub,
          navigate,
          onSaved: setQuota,
        });
      }
    } else if (address.tab === 'context') {
      if (context?.restart)
        content = h(Alert, null, tr('Restart Hermes to finish updating this view.'));
      else if (context) {
        answer = contextAnswer(context.agents || []);
        content = h(ContextView, { data: context, address, navigate });
      }
    } else if (address.tab === 'models') {
      answer = tr('{0} in this selection.', plural(scope.length, 'task', 'tasks'));
      const groups = new Map();
      for (const u of scope) {
        const key = JSON.stringify([u.model || null, u.level || null]);
        if (!groups.has(key)) groups.set(key, { model: u.model, level: u.level, units: [] });
        groups.get(key).units.push(u);
      }
      const allCost = total(scope, 'cost_usd');
      content = h(Table, {
        head: [
          { label: tr('Model'), key: 'model' },
          { label: tr('Level'), key: 'level', type: 'num', left: true },
          { label: tr('Tasks'), key: 'tasks', type: 'num' },
          {
            label: tr('Cost'),
            key: 'cost',
            type: 'num',
            tip: tr('What these tokens would cost at API rates'),
          },
          { label: tr('Share of spend'), key: 'share', type: 'num' },
          { label: tr('Tokens'), key: 'tokens', type: 'num' },
        ],
        rows: [...groups.values()]
          .map((g) => ({ ...g, cost: total(g.units, 'cost_usd') }))
          .sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1))
          .map((g) => {
            const c = g.cost;
            return [
              val(
                h(
                  'button',
                  {
                    type: 'button',
                    onClick: () =>
                      taskFilter({
                        model: g.model || unmeasured,
                        level: g.level || unmeasured,
                        project: address.project,
                      }),
                  },
                  g.model || tr('not measured'),
                ),
                g.model,
              ),
              val(
                h(Level, { level: g.level }),
                levelNames.indexOf(g.level) < 0 ? null : levelNames.indexOf(g.level),
              ),
              num(g.units.length, number(g.units.length, 0)),
              costBar(
                c,
                Math.max(0, ...[...groups.values()].map((x) => total(x.units, 'cost_usd') || 0)),
              ),
              num(
                allCost && c != null ? (100 * c) / allCost : null,
                pct(allCost && c != null ? (100 * c) / allCost : null),
              ),
              num(total(g.units, 'tokens'), compact(total(g.units, 'tokens'))),
            ];
          }),
      });
    } else if (address.tab === 'leads') {
      const periodWords = address.days === 1 ? tr('24 hours') : tr('{0} days', address.days);
      answer = savings.length
        ? tr(
            '{0} to save about {1} in {2}.',
            plural(savings.length, 'way', 'ways'),
            money(savings.reduce((n, p) => n + p.gain_usd, 0)),
            periodWords,
          )
        : tr(
            insights?.warming
              ? 'Still looking for savings.'
              : 'No estimated savings found for this period.',
          );
      const list = (items) =>
        h(
          'ol',
          { className: 'hm-lead-list' },
          ...items.map((p, i) => {
            const f = p.filter || {},
              missing = tr('locale') === 'fr-FR' && (!p.fr?.text || (p.action && !p.fr?.action)),
              display = missing
                ? { text: tr('Calculating…') }
                : tr('locale') === 'fr-FR'
                  ? p.fr
                  : p,
              project = f.project || address.project,
              count = units.filter(
                (u) =>
                  (!project || u.project === project) &&
                  modelMatches(u.model, f.model) &&
                  (!f.level || u.level === f.level) &&
                  (!f.kind || u.kind === f.kind) &&
                  u.started_at >= range[0] &&
                  u.started_at < range[1] &&
                  (!address.day || dayKey(u.started_at) === address.day),
              ).length;
            const known = !pending('summary') && count > 0,
              tasks = plural(count, 'task', 'tasks');
            return h(
              'li',
              { key: p.key || p.id + i },
              h('div', { className: 'hm-lead-icon' }, h(Icon, { name: p.id })),
              h(
                'div',
                { className: 'hm-lead-content' },
                h('small', null, tr('What it costs')),
                h(
                  'strong',
                  missing ? { role: 'status' } : null,
                  f.level && h(Level, { level: f.level }),
                  ' ',
                  display.text,
                ),
                missing && h(BusyBar),
                h('small', null, tr('What to change')),
                display.action && h('p', null, display.action),
              ),
              h(
                'div',
                { className: 'hm-lead-gain' },
                h('small', null, tr('What you save')),
                Number.isFinite(p.gain_usd) && p.gain_usd > 0
                  ? h(
                      SDK.React.Fragment,
                      null,
                      h('strong', null, money(p.gain_usd)),
                      h('span', null, tr('in {0}, estimated', periodWords)),
                    )
                  : h('span', null, tr('Not estimated yet')),
                h(
                  'div',
                  { className: 'hm-lead-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      'aria-label': known ? tr('See the {0}', tasks) : tr('See the tasks'),
                      onClick: () => taskFilter({ ...f, project }),
                    },
                    known ? tasks : tr('Tasks'),
                  ),
                  !missing &&
                    insights?.fix &&
                    h(FixButton, {
                      lead: p,
                      days: address.days,
                      card: insights.fix.cards?.[p.key],
                    }),
                ),
              ),
            );
          }),
        );
      content = h(
        'div',
        null,
        h(
          'p',
          { className: 'hm-muted' },
          tr('Dollars are API prices: on a subscription you save quota, not money.'),
        ),
        insights?.fix &&
          h(
            'p',
            { className: 'hm-muted' },
            tr(
              'Fix me prepares a Kanban card for {0}: you read it and choose the board before it is sent. The card looks for the cause, then asks you before changing a model, routing or a setting.',
              insights.fix.assignee,
            ),
          ),
        savings.length > 0 && list(savings),
        observations.length > 0 &&
          h('section', null, h('h3', null, tr('Worth checking')), list(observations)),
      );
    } else if (address.tab === 'costs') {
      answer =
        now.tokens == null
          ? tr('No usage in this selection.')
          : tr(
              'API-equivalent cost: {0} for {1} tokens in this selection.',
              money(now.cost),
              compact(now.tokens),
            );
      const change = (v, p) => delta(v, p) || tr('change not measured');
      const costFigures = h(Figures, {
        items: [
          [tr('API-equivalent cost'), money(now.cost), change(now.cost, before.cost)],
          ['Tokens', compact(now.tokens), change(now.tokens, before.tokens)],
          [tr('Cost per million tokens'), money(now.cpm), change(now.cpm, before.cpm)],
          [tr('Cache reuse'), pct(now.reuse), change(now.reuse, before.reuse)],
        ],
      });
      const models = analysis.models,
        bins = new Map(),
        step = range[1] - range[0] <= 3 * 86400 ? 3600 : 86400;
      models.forEach((m, i) => {
        m.daily.forEach(([t, tokens, c]) => {
          const key = bucketStart(t, step);
          if (!bins.has(key))
            bins.set(
              key,
              models.map(() => 0),
            );
          bins.get(key)[i] += address.metric === 'tokens' ? tokens : c || 0;
        });
      });
      const { names: series, points } = topSeries(
          models.map((m) => m.name),
          [...bins].sort((a, b) => a[0] - b[0]),
        ),
        max = Math.max(1, ...points.map(([, v]) => v.reduce((a, b) => a + b, 0)));
      const calls = summary?.calls;
      const chart =
        address.metric === 'tokens' &&
        !address.project &&
        !address.model &&
        range[1] - range[0] <= 3 * 86400 &&
        calls?.since != null &&
        calls.since <= range[0]
          ? h(ActivityCurve, { calls, windowRange: range, onSelect: selectRange })
          : h(
              'div',
              null,
              h(
                Plot,
                {
                  range,
                  step,
                  yticks: [0, 1, 2].map((i) => ({
                    pos: i / 2,
                    label:
                      address.metric === 'tokens' ? compact((max * i) / 2) : money((max * i) / 2),
                  })),
                  onSelect: selectRange,
                  chartProps: { 'aria-label': tr('Usage by model') },
                },
                ...points.flatMap(([t, values], i) => {
                  let bottom = 200;
                  return values.map((v, j) => {
                    const height = (200 * v) / max;
                    bottom -= height;
                    return h(
                      'rect',
                      {
                        key: i + '-' + j,
                        x: slot(t, step, ...range).x,
                        y: bottom,
                        width: slot(t, step, ...range).width,
                        height,
                        className: 'hm-model-fill-' + (j % 6),
                      },
                      h(
                        'title',
                        null,
                        series[j] + ' · ' + (address.metric === 'tokens' ? compact(v) : money(v)),
                      ),
                    );
                  });
                }),
              ),
              h(Legend, { models: series }),
            );
      let detail;
      if (view === 'models') {
        const maxCost = Math.max(0, ...models.map((m) => m.cost || 0));
        detail = h(Table, {
          head: [
            col('Model', 'model'),
            col('Billing', 'billing'),
            costCol(),
            col('Cost per million', 'cpm', 'num'),
            col('Trend', 'trend', 'text', { sortable: false }),
            col(tr('Cache reuse'), 'reuse', 'num'),
            col(tr('Cache writes, % of cost'), 'writes', 'num'),
            col('Sessions', 'sessions', 'num'),
            col('Calls', 'calls', 'num'),
            col('Tokens', 'tokens', 'num'),
            col('Cached tokens', 'cached', 'num'),
          ],
          rows: models.map((m) => {
            const known = (summary?.models || []).filter((x) => x.model === m.name),
              billing =
                [
                  ...new Set(
                    known
                      .map((x) => billings[x.billing] && tr(billings[x.billing]))
                      .filter(Boolean),
                  ),
                ].join(', ') || (pending('summary') ? tr('Calculating…') : null),
              calls =
                address.project || address.model || address.day || address.range || !known.length
                  ? null
                  : known.reduce((n, x) => n + (x.calls || 0), 0),
              i = series.indexOf(m.name),
              chip = i >= 0 ? i : series.findIndex((x) => x.startsWith(tr('Other (')));
            return [
              val(
                h(
                  'span',
                  { className: 'hm-model-name' },
                  h('i', {
                    className: 'hm-series hm-chip hm-chip-' + Math.max(0, chip),
                    'aria-hidden': true,
                  }),
                  m.name,
                ),
                m.name,
              ),
              val(billing || tr('not measured'), billing),
              costBar(m.cost, maxCost),
              num(m.cost_per_million, money(m.cost_per_million)),
              h(
                'svg',
                {
                  viewBox: '0 0 100 24',
                  width: 80,
                  height: 24,
                  role: 'img',
                  'aria-label': tr('Cost per million over time'),
                },
                h('polyline', {
                  fill: 'none',
                  stroke: 'currentColor',
                  strokeWidth: 2,
                  points: (() => {
                    const v = m.daily.map(([, t, c]) => (t && c != null ? (c / t) * 1e6 : null)),
                      max = Math.max(1, ...v.filter((x) => x != null));
                    return v
                      .map((x, i) =>
                        x == null
                          ? null
                          : (100 * i) / Math.max(1, v.length - 1) + ',' + (24 - (x / max) * 22),
                      )
                      .filter(Boolean)
                      .join(' ');
                  })(),
                }),
              ),
              num(m.cache_reuse, pct(m.cache_reuse == null ? null : m.cache_reuse * 100)),
              num(
                m.cache_write_share,
                pct(m.cache_write_share == null ? null : m.cache_write_share * 100),
              ),
              num(m.sessions, number(m.sessions, 0)),
              num(calls, pending('summary') ? tr('Calculating…') : number(calls, 0)),
              num(m.tokens, compact(m.tokens)),
              num(m.read, compact(m.read)),
            ];
          }),
        });
      } else if (view === 'projects') {
        const maxCost = Math.max(0, ...analysis.projects.map((p) => p.cost || 0));
        detail = h(Table, {
          head: [
            col('Project', 'project'),
            costCol(),
            col('Share', 'share', 'num'),
            col('Tokens', 'tokens', 'num'),
            col('Sessions', 'sessions', 'num'),
          ],
          rows: analysis.projects.map((p) => [
            val(
              h('button', { type: 'button', onClick: () => navigate({ project: p.name }) }, p.name),
              p.name,
            ),
            costBar(p.cost, maxCost),
            num(p.share, pct(p.share == null ? null : p.share * 100)),
            num(p.tokens, compact(p.tokens)),
            num(p.sessions, number(p.sessions, 0)),
          ]),
        });
      } else if (view === 'calendar')
        detail = h(Calendar, {
          days: analysis.calendar,
          metric: address.metric,
          selected: address.day,
          period,
          navigate,
        });
      else {
        const peak = Math.max(1, ...analysis.hours.map((x) => x.cost || 0));
        detail = h(
          'div',
          { className: 'hm-hours', role: 'list', 'aria-label': tr('Hours') },
          ...analysis.hours.map((x) => {
            const hour = String(x.hour).padStart(2, '0') + ':00',
              cost = money(x.cost),
              tokens = compact(x.tokens);
            return h(
              'div',
              {
                key: x.hour,
                tabIndex: 0,
                role: 'listitem',
                'aria-label': tr('{0} · cost: {1} · tokens: {2}', hour, cost, tokens),
                title: hour + ' · ' + cost + ' · ' + tokens + ' tokens',
              },
              h('span', { style: { height: (100 * (x.cost || 0)) / peak + '%' } }),
              h('small', null, x.hour % 3 === 0 ? x.hour + ' h' : ''),
            );
          }),
        );
      }
      content = !insights?.facts
        ? h(
            'p',
            { role: errors.insights ? 'alert' : 'status' },
            errors.insights
              ? tr('Cost data unavailable: ') + errors.insights
              : tr('Loading cost data…'),
          )
        : h(
            'div',
            null,
            costFigures,
            h(
              'div',
              { className: 'hm-subviews', role: 'group', 'aria-label': tr('Metric') },
              ...metrics.map(([id, label]) =>
                h(
                  'button',
                  {
                    type: 'button',
                    key: id,
                    'aria-pressed': address.metric === id,
                    onClick: () => navigate({ metric: id }),
                  },
                  tr(label),
                ),
              ),
            ),
            chart,
            controls,
            detail,
          );
    } else {
      answer =
        plural(filtered.length, 'task', 'tasks') +
        (!filtered.length
          ? '.'
          : cost == null
            ? tr(' · API-equivalent cost not measured.')
            : tr(
                ' · API-equivalent cost: {0} in total, {1} on average.',
                money(cost),
                money(cost / filtered.filter((u) => u.cost_usd != null).length),
              ));
      const select = (key, label, values) => {
        // A select only accepts strings. Keep its placeholder distinct even for a model named "none".
        let missing = 'none';
        while (values.includes(missing)) missing += '-';
        const selected = address[key];
        return h(
          'label',
          { key },
          tr(label),
          h(
            'select',
            {
              value: selected === unmeasured ? missing : selected || '',
              onChange: (e) => {
                const value = e.target.value;
                navigate({ [key]: value === missing ? unmeasured : value || null });
              },
            },
            h('option', { value: '' }, tr('All')),
            key !== 'type' &&
              (selected === unmeasured || scope.some((u) => !u[key])) &&
              h('option', { value: missing }, tr('not measured')),
            ...values
              .filter(Boolean)
              .map((v) =>
                h(
                  'option',
                  { key: v, value: v },
                  key === 'type' ? tr(kinds[v] || v) : key === 'level' ? fmtLevel(v) : v,
                ),
              ),
          ),
        );
      };
      const filters = (list) =>
        h(
          'div',
          { className: 'hm-task-filters' },
          select('type', 'Type', Object.keys(kinds)),
          select('level', 'Level', levelNames),
          select(
            'model',
            'Model',
            [
              ...new Set(
                [...scope.map((u) => u.model), address.model].filter((v) => v && v !== unmeasured),
              ),
            ].sort(),
          ),
          h(
            'label',
            null,
            tr('Search'),
            h('input', {
              type: 'search',
              value: address.q,
              onChange: (e) => navigate({ q: e.target.value }),
            }),
          ),
          h(
            'button',
            {
              type: 'button',
              disabled: !list.length,
              onClick: () =>
                downloadTasks(
                  list.map(({ i }) => filtered[i]),
                  address.days,
                ),
            },
            tr('Export CSV'),
          ),
        );
      if (view === 'list')
        content = h(Table, {
          toolbar: filters,
          emptyText: tr('No task matches these filters.'),
          head: [
            col('Task', 'task', 'text', { width: '32%' }),
            col('Type', 'type', 'text', { width: '8%' }),
            col('Level', 'level', 'num', { left: true, width: '6.5%' }),
            col('Model', 'model', 'text', { width: '12%' }),
            col('Tools', 'tools', 'num', { width: '6%' }),
            col('Calls', 'calls', 'num', { width: '6%' }),
            col('Duration', 'duration', 'num', { width: '9%' }),
            col('Tokens', 'tokens', 'num', { width: '7.5%' }),
            col('Started', 'date', 'num', { width: '8%' }),
            { ...costCol(), width: '7%' },
            ...(hasSession
              ? [col('Open session', 'sessionOpen', 'text', { sortable: false })]
              : []),
          ],
          sortKey: address.sort,
          sortDir: address.dir,
          onSort: (sort, dir) => navigate({ sort, dir }),
          rowGroups: sorted.map((u) => u.project),
          rows: sorted.map((u) => [
            val(
              h(
                'div',
                { className: 'hm-task-line' },
                taskLabel(u.title, shortTitle(u)),
                u.kind === 'card' && cardId(u),
              ),
              u.title,
            ),
            val(tr(kinds[u.kind] || 'not measured'), kinds[u.kind]),
            val(
              h(Level, { level: u.level }),
              levelNames.includes(u.level) ? levelNames.indexOf(u.level) : null,
            ),
            val(u.model || tr('not measured'), u.model),
            num(u.tool_calls, number(u.tool_calls, 0)),
            num(u.api_calls, number(u.api_calls, 0)),
            num(u.active_s, sec(u.active_s)),
            num(u.tokens, compact(u.tokens)),
            num(u.started_at, date(u.started_at)),
            costBar(u.cost_usd, Math.max(0, ...sorted.map((x) => x.cost_usd || 0))),
            ...(hasSession ? [sessionButton(u)] : []),
          ]),
        });
      else if (view === 'subagents')
        content = h(SubagentTasks, {
          sessions: (insights?.sessions || []).filter(
            (t) => t.started_at >= range[0] && t.started_at < range[1],
          ),
          filter: address,
        });
      else if (view === 'profiles') {
        const profiles = [...new Set(filtered.map((u) => u.profile || 'not measured'))],
          max = Math.max(
            0,
            ...profiles.map(
              (p) =>
                total(
                  filtered.filter((u) => (u.profile || 'not measured') === p),
                  'cost_usd',
                ) || 0,
            ),
          );
        content = h(Table, {
          head: [
            col('Profile', 'profile'),
            col('Tasks', 'tasks', 'num'),
            col('Tokens', 'tokens', 'num'),
            costCol(),
            col('Median duration', 'duration', 'num'),
          ],
          rows: profiles.map((p) => {
            const list = filtered.filter((u) => (u.profile || 'not measured') === p),
              t = total(list, 'tokens'),
              c = total(list, 'cost_usd'),
              d = median(list.map((u) => u.active_s));
            return [
              val(p === 'not measured' ? tr('not measured') : p, p === 'not measured' ? null : p),
              num(list.length, number(list.length, 0)),
              num(t, compact(t)),
              costBar(c, max),
              num(d, sec(d)),
            ];
          }),
        });
      } else content = h(WorkCharts, { units: filtered, range, only: view, onSelect: selectRange });
    }
    if (
      address.day &&
      (address.tab === 'models' || address.tab === 'tasks') &&
      localTime(shiftDay(address.day, 1)) <= period.start
    ) {
      const label = date(localTime(address.day, 12), { month: 'short', day: 'numeric' }),
        age =
          Math.ceil(
            (Date.parse(dayKey(period.end - 1) + 'T00:00:00Z') -
              Date.parse(address.day + 'T00:00:00Z')) /
              86400000,
          ) + 1,
        next = [7, 30, 90].find((n) => n > address.days && n >= age);
      answer = '';
      content = h(
        'div',
        { className: 'hm-outside' },
        h(
          'p',
          null,
          tr(
            '{0} is outside the last {1}.',
            label,
            address.days === 1 ? tr('24 hours') : tr('{0} days', address.days),
          ),
        ),
        next
          ? h(
              'button',
              { type: 'button', onClick: () => navigate({ days: next, day: address.day }) },
              tr('Show the last {0} days', next),
            )
          : h(
              'p',
              null,
              tr(
                address.tab === 'tasks'
                  ? 'Tasks are listed for the last 90 days only.'
                  : 'Models are listed for the last 90 days only.',
              ),
            ),
      );
    }
    const needs = {
      costs: ['insights'],
      quotas: ['quota'],
      context: ['context'],
      models: ['summary'],
      leads: ['insights'],
      tasks: view === 'subagents' ? ['insights', 'summary'] : ['summary'],
    }[address.tab];
    const waiting = needs.filter(pending);
    const panelRef = useRef(null),
      arrived = useRef(null);
    const viewKey = address.tab + ':' + view;
    useEffect(() => {
      if (waiting.length || errors[needs[0]]) return;
      if (arrived.current === viewKey) return;
      arrived.current = viewKey;
      const node = panelRef.current;
      if (!node) return;
      const runs = enter(
        node.querySelectorAll(
          '.hm-figure,.hm-q-card,.hm-table tbody tr,.hm-lead-list li,.hm-task-bar',
        ),
      );
      const bars = [
        ...node.querySelectorAll(
          '.hm-plot-area svg rect[class*=hm-model-fill],.hm-plot-area svg rect[class*=hm-fill-],.hm-hours span',
        ),
      ];
      bars.forEach((n, i) => {
        const a = animate(
          n,
          { transform: ['scaleY(0)', 'scaleY(1)'] },
          { duration: 0.38, delay: Math.min(i * 0.012, 0.25), ease: 'easeOut' },
        );
        n.style.transformOrigin = 'center bottom';
        a?.finished.then(() => {
          n.style.removeProperty('transform');
          n.style.removeProperty('transform-origin');
        });
        runs.push(a);
      });
      [...node.querySelectorAll('.hm-cal-column')].forEach((n, i) => {
        const a = animate(
          n,
          { opacity: [0, 1] },
          { duration: 0.3, delay: Math.min(i * 0.008, 0.3) },
        );
        a?.finished.then(() => n.style.removeProperty('opacity'));
        runs.push(a);
      });
      return () =>
        runs.forEach((a) => {
          a?.cancel();
        });
    }, [viewKey, waiting.length > 0, !!errors[needs[0]]]);
    const nextPeriod = [7, 30, 90].find((n) => n > address.days),
      hasFilters = !!(
        address.project ||
        address.model ||
        address.level ||
        address.type ||
        address.q ||
        address.day ||
        address.range
      );
    const emptyPeriod =
      address.tab === 'costs'
        ? insights?.facts && !hasFilters && now.tokens == null
        : address.tab === 'models' || address.tab === 'tasks'
          ? summary && summary.overview?.tasks === 0
          : false;
    const outsideDay =
      address.day &&
      (address.tab === 'models' || address.tab === 'tasks') &&
      localTime(shiftDay(address.day, 1)) <= period.start;
    if (!waiting.length && !errors[needs[0]] && !outsideDay) {
      if (emptyPeriod) {
        answer = '';
        content = h(
          Empty,
          {
            action: nextPeriod ? tr('Show the last {0} days', nextPeriod) : null,
            onClick: () => navigate({ days: nextPeriod }),
          },
          pluginContext?.i18n?.t('locale') === 'fr-FR'
            ? 'Aucune utilisation enregistrée ' +
                (address.days === 1
                  ? 'ces dernières 24 heures'
                  : 'ces ' + address.days + ' derniers jours') +
                '.'
            : 'No usage recorded in the last ' +
                (address.days === 1 ? '24 hours' : address.days + ' days') +
                '.',
        );
      } else if (
        (address.tab === 'models' && !scope.length) ||
        (address.tab === 'costs' && now.tokens == null && hasFilters) ||
        (address.tab === 'tasks' && !filtered.length && hasFilters)
      ) {
        answer = '';
        content = h(
          Empty,
          {
            action: tr('Clear filters'),
            onClick: () =>
              navigate({
                project: null,
                model: null,
                level: null,
                type: null,
                q: '',
                day: null,
                range: null,
              }),
          },
          address.tab === 'tasks'
            ? tr('No task matches these filters.')
            : tr('No usage matches these filters.'),
        );
      } else if (address.tab === 'tasks' && !filtered.length) {
        answer = '';
        content = h(
          Empty,
          null,
          pluginContext?.i18n?.t('locale') === 'fr-FR'
            ? 'Aucune utilisation enregistrée ' +
                (address.days === 1
                  ? 'ces dernières 24 heures'
                  : 'ces ' + address.days + ' derniers jours') +
                '.'
            : 'No usage recorded in the last ' +
                (address.days === 1 ? '24 hours' : address.days + ' days') +
                '.',
        );
      } else if (address.tab === 'leads' && !leads.length && !insights?.warming) {
        answer = '';
        content = h(Empty, null, tr('No estimated savings found for this period.'));
      }
    }
    if (errors[needs[0]]) {
      answer = '';
      content = null;
    } else if (waiting.length) {
      answer = '';
      content = h(Loading, {
        tab: address.tab,
        days: address.days,
        failure: waiting.some((name) => sources[name]?.failure),
      });
    }
    const stale =
      !waiting.length &&
      needs.some(
        (name) => sources[name]?.period?.days != null && sources[name].period.days !== address.days,
      );
    const refreshing = busy && !waiting.length;
    const shortQuotas = (quota?.subscriptions || []).filter(quotaShort).length,
      badges = {
        quotas: shortQuotas,
        context: (context?.agents || []).filter((a) => a.change?.rise).length,
        leads: savings.length,
      };
    const panelControls =
      address.tab !== 'costs' || waiting.length || errors[needs[0]] ? controls : null;
    function tabKey(e, index) {
      let next;
      if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      else return;
      e.preventDefault();
      changeTab(tabs[next][0]);
      document.getElementById('hm-tab-' + tabs[next][0])?.focus();
    }
    if (outdated)
      return h(
        'main',
        { className: 'hm-root' },
        h(
          'div',
          { className: 'hm-wrap' },
          h('p', { role: 'alert' }, tr('Restart Hermes to finish updating this page.')),
        ),
      );
    return [
      h(
        'main',
        {
          key: 'page',
          className: 'hm-root',
          ref: rootRef,
          onMouseMove: showTip,
          onMouseLeave: hideTip,
          onFocus: showTip,
          onBlur: hideTip,
        },
        h('div', { role: 'tooltip', className: 'hm-tooltip', ref: tipRef, hidden: true }),
        h(
          'div',
          { className: 'hm-frame' },
          h(
            'div',
            { className: 'hm-layout' },
            h(
              'details',
              { className: 'hm-mobile-project' },
              h('summary', null, tr('Project: ') + (address.project || tr('All projects'))),
              h(Rack, {
                data: summary,
                pending: pending('summary'),
                selected: address.project,
                navigate,
                mobile: true,
              }),
            ),
            h(
              'div',
              { className: 'hm-desktop-project' },
              h(Rack, {
                data: summary,
                pending: pending('summary'),
                selected: address.project,
                navigate,
              }),
            ),
            h(
              'div',
              { className: 'hm-wrap' },
              h(
                'header',
                { className: 'hm-header' },
                title(),
                h('p', { className: 'hm-pane-title' }, address.project || tr('All projects')),
                h(
                  'div',
                  { className: 'hm-header-controls' },
                  h(
                    'div',
                    { className: 'hm-period', 'aria-label': tr('Period') },
                    ...[1, 7, 30, 90].map((n) =>
                      h(
                        'button',
                        {
                          key: n,
                          type: 'button',
                          'aria-pressed': address.days === n,
                          onClick: () => navigate({ days: n }),
                        },
                        n === 1 ? '24 h' : n + ' ' + tr('d'),
                      ),
                    ),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'hm-refresh' + (busy ? ' hm-refreshing' : ''),
                      onClick: () => setRetry((n) => n + 1),
                    },
                    h(Icon, { name: 'refresh' }),
                    pluginContext?.i18n?.t('refresh') || locales.en.refresh,
                  ),
                  h(
                    'span',
                    { className: 'hm-updated' },
                    pending('summary')
                      ? tr('Calculating…')
                      : summary?.generated_at
                        ? tr('Updated at ') +
                          date(summary.generated_at, { hour: '2-digit', minute: '2-digit' })
                        : '',
                  ),
                ),
              ),
              h(
                'nav',
                { className: 'hm-tabs', role: 'tablist', 'aria-label': tr('Views') },
                ...tabs.map(([id, english], i) => {
                  const label = pluginContext?.i18n?.t(id) || english;
                  return h(
                    'button',
                    {
                      key: id,
                      type: 'button',
                      role: 'tab',
                      id: 'hm-tab-' + id,
                      'aria-label': label + (badges[id] ? ' ' + badges[id] : ''),
                      'aria-selected': address.tab === id,
                      'aria-controls': 'hm-panel',
                      tabIndex: address.tab === id ? 0 : -1,
                      onKeyDown: (e) => tabKey(e, i),
                      onClick: () => changeTab(id),
                    },
                    h(Icon, { name: id }),
                    label,
                    badges[id] > 0 ? h('span', { className: 'hm-badge' }, badges[id]) : null,
                  );
                }),
              ),
              errors.summary &&
                h(
                  Alert,
                  { retry: () => setRetry((n) => n + 1) },
                  tr('Could not load the task data: ') + warning(errors.summary) + ' ',
                ),
              failures.length > 0 && h(Alert, null, failures.map(warning).join(' · ')),
              notes.length > 0 &&
                h('p', { role: 'note', className: 'hm-muted' }, notes.map(warning).join(' · ')),
              !['quotas', 'context'].includes(address.tab) &&
                (address.range || address.day) &&
                h(
                  'div',
                  { className: 'hm-zoom' },
                  h(
                    'button',
                    { type: 'button', onClick: () => navigate({ range: null, day: null }) },
                    tr('Range: ') +
                      (address.day
                        ? date(localTime(address.day), {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : date(range[0]) + ' – ' + date(range[1])) +
                      ' ×',
                  ),
                  address.range &&
                    h(
                      'button',
                      {
                        type: 'button',
                        disabled: !zoomHistory.length,
                        onClick: () => moveZoom(true),
                      },
                      tr('← Back'),
                    ),
                  address.range &&
                    h(
                      'button',
                      {
                        type: 'button',
                        disabled: !zoomForward.length,
                        onClick: () => moveZoom(false),
                      },
                      tr('Forward →'),
                    ),
                ),
              h(
                'section',
                {
                  id: 'hm-panel',
                  role: 'tabpanel',
                  'aria-labelledby': 'hm-tab-' + address.tab,
                  className: 'hm-panel',
                  ref: panelRef,
                },
                refreshing && h(BusyBar),
                refreshing &&
                  h('span', { role: 'status', className: 'hm-sr' }, tr('Loading figures...')),
                h(
                  'div',
                  { className: stale ? 'hm-stale' : undefined },
                  h('h2', null, question[address.tab]),
                  answer && h('p', { className: 'hm-answer' }, answer),
                  panelControls,
                  errors.quota &&
                    address.tab === 'quotas' &&
                    h(
                      Alert,
                      { retry: () => setRetry((n) => n + 1) },
                      tr('Could not load the quotas: ') + warning(errors.quota),
                    ),
                  errors.context &&
                    address.tab === 'context' &&
                    h(
                      Alert,
                      { retry: () => setRetry((n) => n + 1) },
                      tr('Could not load the context data: ') + warning(errors.context),
                    ),
                  errors.insights &&
                    needs.includes('insights') &&
                    h(
                      Alert,
                      { retry: errors.summary ? null : () => setRetry((n) => n + 1) },
                      tr('Could not load the cost data: ') + warning(errors.insights),
                    ),
                  content,
                ),
                h(
                  'details',
                  { className: 'hm-how' },
                  h('summary', null, tr('How it is calculated')),
                  h(
                    'p',
                    null,
                    {
                      context: contextHow(context?.alert),
                      quotas: tr(
                        'The forecast is the highest of the four estimates; what is left to spare is 100% minus the reserve minus the forecast. A reading older than 15 minutes is not used. Percentages of different windows or subscriptions are never added.',
                      ),
                      costs: tr(
                        'Costs are what the same tokens would cost at API rates; subscriptions are not billed per token. Tokens include input, output, cache reads and cache writes.',
                      ),
                      models: tr(
                        'Levels come from tool calls, active time and model calls. Costs are API-rate equivalents; subscriptions are not billed per token.',
                      ),
                      leads: tr(
                        'Savings are estimates at API rates from the usage recorded in this period. Each button opens the matching tasks.',
                      ),
                      tasks: tr(
                        'A task is a Kanban card, a sub-agent run or one chat request started in the selected period. Levels come from tool calls, active time and model calls.',
                      ),
                    }[address.tab],
                  ),
                  counted &&
                    h(
                      'p',
                      null,
                      tr('Counted profiles: ') +
                        counted.join(', ') +
                        tr('. Add others in the plugin setting '),
                      h('code', null, 'profiles'),
                      '.',
                    ),
                ),
              ),
            ),
          ),
        ),
      ),
      h(RequestSlot, { key: 'request' }),
    ];
  }
export default {id:'hermes-metrics',name:'Usage',register(ctx) {
  rest=ctx.rest; pluginContext=ctx;
  if (ctx.i18n) ctx.i18n.register(bundles);
  const style=document.createElement('style'); style.dataset.plugin='hermes-metrics';
  style.textContent=".hm-root {\n  color: var(--ui-text-primary, var(--midground, var(--foreground)));\n  background: var(--portal-page-background, var(--background));\n  min-height: 100%;\n  font: inherit;\n  line-height: 1.5;\n}\n.hm-root * {\n  box-sizing: border-box;\n  min-width: 0;\n}\n.hm-root .hm-wrap {\n  max-width: 1500px;\n  margin: auto;\n  padding: 32px clamp(16px, 3cqi, 48px) 72px;\n}\n.hm-root h1,\n.hm-root h2,\n.hm-root p {\n  margin: 0;\n}\n.hm-root h1 {\n  font-size: clamp(30px, 4cqi, 48px);\n  letter-spacing: -0.04em;\n  line-height: 1.1;\n}\n.hm-root h2 {\n  font-size: 22px;\n  letter-spacing: -0.02em;\n  line-height: 1.25;\n}\n.hm-root button,\n.hm-root summary {\n  font: inherit;\n  cursor: pointer;\n}\n.hm-root button,\n.hm-root a,\n.hm-root summary {\n  touch-action: manipulation;\n}\n.hm-root a {\n  color: var(--ui-text-primary, var(--midground, var(--foreground)));\n  text-underline-offset: 3px;\n}\n.hm-root button {\n  color: inherit;\n}\n.hm-root button:focus-visible,\n.hm-root a:focus-visible,\n.hm-root summary:focus-visible,\n.hm-root [role=\"tabpanel\"]:focus-visible {\n  outline: 2px solid var(--dt-primary-solid, var(--ui-accent, var(--midground, var(--foreground))));\n  outline-offset: 3px;\n}\n.hm-root .hm-header {\n  display: flex;\n  align-items: end;\n  justify-content: space-between;\n  gap: 24px;\n  padding-bottom: 26px;\n  border-bottom: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n}\n.hm-root .hm-period,\n.hm-root .hm-tabs {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n}\n.hm-root .hm-period {\n  flex: none;\n  padding: 4px;\n  background: var(\n    --ui-bg-elevated,\n    color-mix(\n      in srgb,\n      var(--midground-base, var(--foreground)) 8%,\n      var(--background-base, var(--background))\n    )\n  );\n  border: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  border-radius: 10px;\n}\n.hm-root .hm-period button,\n.hm-root .hm-tabs button {\n  min-height: 44px;\n  padding: 8px 14px;\n  border: 1px solid transparent;\n  border-radius: 7px;\n  background: transparent;\n}\n.hm-root .hm-period button[aria-pressed=\"true\"],\n.hm-root .hm-tabs button[aria-selected=\"true\"] {\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n  color: var(--portal-page-background, var(--background));\n}\n.hm-root .hm-table button {\n  min-height: 44px;\n  border: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  border-radius: 7px;\n  background: var(--portal-page-background, var(--background));\n  padding: 6px 12px;\n}\n.hm-root .hm-figures {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));\n  gap: 10px;\n  margin: 24px 0;\n}\n.hm-root .hm-figure {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  text-align: left;\n  gap: 8px;\n  min-height: 155px;\n  padding: 17px;\n  border: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  border-radius: 10px;\n  background: var(\n    --ui-bg-card,\n    color-mix(\n      in srgb,\n      var(--midground-base, var(--foreground)) 4%,\n      var(--background-base, var(--background))\n    )\n  );\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-figure:hover {\n  border-color: var(--ui-text-primary, var(--midground, var(--foreground)));\n}\n.hm-root .hm-figure > span {\n  font-size: 13px;\n  font-weight: 600;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-figure strong {\n  font-size: clamp(23px, 2.4cqi, 33px);\n  letter-spacing: -0.04em;\n  line-height: 1.15;\n}\n.hm-root .hm-figure small {\n  font-size: 12px;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-section {\n  margin-top: 28px;\n}\n.hm-root .hm-box {\n  padding: 22px;\n  background: var(\n    --ui-bg-card,\n    color-mix(\n      in srgb,\n      var(--midground-base, var(--foreground)) 4%,\n      var(--background-base, var(--background))\n    )\n  );\n  border: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  border-radius: 12px;\n}\n.hm-root .hm-muted,\n.hm-root .hm-pending {\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n  font-size: 13px;\n}\n.hm-root .hm-series {\n  display: block;\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n}\n.hm-root .hm-series-1 {\n  opacity: 0.7;\n  background: var(--dt-primary-solid, var(--ui-accent, var(--midground, var(--foreground))));\n}\n.hm-root .hm-series-2 {\n  opacity: 0.65;\n  background: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-series-4 {\n  opacity: 0.9;\n  background: transparent;\n  background-image: radial-gradient(\n    var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground))) 1px,\n    transparent 1.5px\n  );\n  background-size: 4px 4px;\n  box-shadow: inset 0 0 0 1px\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n}\n.hm-root .hm-series-3 {\n  opacity: 0.8;\n  background: var(\n    --ui-stroke-secondary,\n    color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n  );\n  background-image: repeating-linear-gradient(\n    45deg,\n    transparent 0 3px,\n    var(--ui-text-primary, var(--midground, var(--foreground))) 3px 4px\n  );\n}\n.hm-root .hm-legend {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 10px 18px;\n  font-size: 12px;\n  margin-top: 12px;\n}\n.hm-root .hm-legend span {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-legend i {\n  width: 12px;\n  height: 12px;\n  flex: none;\n}\n.hm-root .hm-tabs {\n  border-bottom: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  padding-bottom: 10px;\n}\n.hm-root .hm-tabs button {\n  font-weight: 600;\n}\n.hm-root .hm-panel {\n  padding-top: 18px;\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-table {\n  border-collapse: collapse;\n  width: 100%;\n  font-size: 13px;\n  text-align: left;\n  table-layout: auto;\n}\n.hm-root .hm-table th,\n.hm-root .hm-table td {\n  border-bottom: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  padding: 12px 8px;\n  vertical-align: top;\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-table th {\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n  font-size: 11px;\n  text-transform: uppercase;\n  letter-spacing: 0.04em;\n}\n.hm-root .hm-table td:first-child {\n  font-weight: 600;\n}\n.hm-root .hm-table th,\n.hm-root .hm-table td:not(:first-child) {\n  white-space: nowrap;\n  overflow-wrap: normal;\n}\n.hm-root .hm-table td:first-child {\n  min-width: 220px;\n}\n.hm-root .hm-how {\n  margin-top: 32px;\n  padding: 18px 0;\n  border-top: 1px solid\n    var(\n      --ui-stroke-secondary,\n      color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n    );\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-how summary {\n  color: var(--ui-text-primary, var(--midground, var(--foreground)));\n  font-weight: 600;\n  min-height: 44px;\n}\n.hm-root .hm-how p {\n  margin: 12px 0;\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-figures {\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-wrap {\n    padding: 22px 16px 56px;\n  }\n  .hm-root .hm-header {\n    display: block;\n  }\n  .hm-root .hm-period {\n    display: inline-flex;\n    margin-top: 18px;\n  }\n  .hm-root .hm-figures {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n  .hm-root .hm-figure {\n    min-height: 136px;\n    padding: 14px;\n  }\n  .hm-root .hm-box {\n    padding: 16px;\n  }\n}\n@container hm (max-width: 1400px) {\n  .hm-root .hm-table,\n  .hm-root .hm-table tbody,\n  .hm-root .hm-table tr,\n  .hm-root .hm-table td {\n    display: block;\n    width: 100%;\n  }\n  .hm-root .hm-table thead {\n    display: none;\n  }\n  .hm-root .hm-table tr {\n    border: 1px solid\n      var(\n        --ui-stroke-secondary,\n        color-mix(in srgb, var(--midground-base, var(--foreground)) 15%, transparent)\n      );\n    border-radius: 9px;\n    margin-bottom: 10px;\n    padding: 10px;\n  }\n  .hm-root .hm-table td {\n    display: grid;\n    grid-template-columns: minmax(90px, 1fr) minmax(0, 2fr);\n    gap: 8px;\n    padding: 5px 0;\n    border: 0;\n  }\n  .hm-root .hm-table td:before {\n    content: attr(data-label);\n    font-size: 11px;\n    text-transform: uppercase;\n    color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n    font-weight: 600;\n  }\n  .hm-root .hm-table td:first-child {\n    min-width: 0;\n  }\n  .hm-root .hm-table td:not(:first-child) {\n    white-space: normal;\n  }\n}\n@container hm (max-width: 340px) {\n  .hm-root .hm-figures {\n    grid-template-columns: 1fr;\n  }\n}\n.hm-root .hm-svg {\n  display: block;\n  width: 100%;\n  height: 210px;\n  max-width: 100%;\n  margin-top: 16px;\n  overflow: hidden;\n}\n.hm-root .hm-select-chart {\n  touch-action: none;\n  cursor: crosshair;\n}\n.hm-root .hm-selection {\n  fill: var(--dt-primary-solid, var(--ui-accent, var(--midground, var(--foreground))));\n  opacity: 0.2;\n  pointer-events: none;\n}\n.hm-root .hm-box > button {\n  min-height: 44px;\n  padding: 8px 14px;\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 7px;\n  background: transparent;\n}\n.hm-root .hm-gantt-row {\n  display: grid;\n  grid-template-columns: minmax(0, 200px) minmax(0, 1fr);\n  align-items: center;\n  gap: 10px;\n  font-size: 12px;\n}\n.hm-root .hm-gantt-row > span {\n  overflow-wrap: anywhere;\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-gantt-row {\n    display: block;\n    margin-bottom: 8px;\n  }\n  .hm-root .hm-gantt-row > span {\n    display: block;\n  }\n}\n.hm-root {\n  --hm-level-simple: var(\n    --color-success,\n    var(--ui-success, var(--color-foreground, var(--midground, var(--foreground))))\n  );\n  --hm-level-medium: var(\n    --color-warning,\n    var(\n      --ui-status-warning,\n      var(--ui-warning, var(--color-foreground, var(--midground, var(--foreground))))\n    )\n  );\n  --hm-level-hard: var(\n    --color-destructive,\n    var(\n      --ui-danger,\n      var(--dt-destructive, var(--color-foreground, var(--midground, var(--foreground))))\n    )\n  );\n  --hm-model-0: var(\n    --color-primary,\n    var(--ui-accent, var(--primary, var(--midground, var(--foreground))))\n  );\n  --hm-model-1: var(--hm-level-simple);\n  --hm-model-2: var(--hm-level-medium);\n  --hm-model-3: var(--hm-level-hard);\n  --hm-model-4: var(\n    --color-accent,\n    var(--ui-accent-secondary, var(--ui-accent, var(--midground, var(--foreground))))\n  );\n  --hm-model-5: var(\n    --color-muted-foreground,\n    var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)))\n  );\n}\n.hm-root .hm-fill-0 {\n  fill: var(--hm-level-simple);\n}\n.hm-root .hm-fill-1 {\n  fill: var(--hm-level-medium);\n}\n.hm-root .hm-fill-2 {\n  fill: var(--hm-level-hard);\n}\n.hm-root .hm-level-simple,\n.hm-root .hm-level-legend .hm-series-0 {\n  background: var(--hm-level-simple);\n}\n.hm-root .hm-level-medium,\n.hm-root .hm-level-legend .hm-series-1 {\n  background: var(--hm-level-medium);\n}\n.hm-root .hm-level-hard,\n.hm-root .hm-level-legend .hm-series-2 {\n  background: var(--hm-level-hard);\n}\n.hm-root .hm-model-legend .hm-series {\n  background-image: none;\n  opacity: 1;\n}\n.hm-root .hm-level-legend .hm-series {\n  background-image: none;\n  opacity: 1;\n}\n.hm-root .hm-model-legend .hm-series-0 {\n  background: var(--hm-model-0);\n}\n.hm-root .hm-model-legend .hm-series-1 {\n  background: var(--hm-model-1);\n}\n.hm-root .hm-model-legend .hm-series-2 {\n  background: var(--hm-model-2);\n}\n.hm-root .hm-model-legend .hm-series-3 {\n  background: var(--hm-model-3);\n}\n.hm-root .hm-model-legend .hm-series-4 {\n  background: var(--hm-model-4);\n  box-shadow: none;\n}\n.hm-root .hm-model-legend .hm-series-5 {\n  background: var(--hm-model-5);\n}\n.hm-root .hm-plot {\n  display: flex;\n  gap: 8px;\n  margin: 26px 8px 26px 0;\n}\n.hm-root .hm-y-axis {\n  width: 55px;\n  flex: none;\n  position: relative;\n  height: 210px;\n  color: var(\n    --color-muted-foreground,\n    var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)))\n  );\n  font-size: 11px;\n  text-align: right;\n}\n.hm-root .hm-y-axis span {\n  position: absolute;\n  right: 0;\n  transform: translateY(50%);\n  white-space: nowrap;\n}\n.hm-root .hm-plot-main {\n  flex: 1;\n  min-width: 0;\n}\n.hm-root .hm-plot-area {\n  height: 210px;\n  position: relative;\n}\n.hm-root .hm-plot-area .hm-svg {\n  height: 100%;\n  margin: 0;\n  position: relative;\n  overflow: visible;\n}\n.hm-root .hm-gridline {\n  position: absolute;\n  width: 100%;\n  border-top: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  opacity: 0.6;\n  pointer-events: none;\n}\n.hm-root .hm-x-axis {\n  height: 20px;\n  position: relative;\n  font-size: 11px;\n  color: var(\n    --color-muted-foreground,\n    var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)))\n  );\n}\n.hm-root .hm-x-axis span {\n  position: absolute;\n  top: 5px;\n  transform: translateX(-50%);\n  white-space: nowrap;\n}\n.hm-root .hm-gantt-row > span {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.hm-root .hm-q-source > span {\n  text-decoration: underline;\n  text-underline-offset: 3px;\n}\n.hm-root .hm-x-axis span:first-child {\n  transform: none;\n}\n.hm-root .hm-x-axis span:last-child {\n  transform: translateX(-100%);\n}\n.hm-root .hm-x-axis-bars span:first-child,\n.hm-root .hm-x-axis-bars span:last-child {\n  transform: translateX(-50%);\n}\n.hm-root .hm-tick-extra {\n  display: none;\n}\n.hm-root .hm-gantt-row {\n  grid-template-columns: minmax(0, 220px) minmax(0, 1fr);\n  height: 22px;\n}\n.hm-root .hm-gantt-track {\n  height: 18px;\n  position: relative;\n}\n.hm-root .hm-gantt-bar {\n  position: absolute;\n  height: 14px;\n  top: 2px;\n  min-width: 3px;\n  border-radius: 2px;\n}\n.hm-root .hm-gantt-axis {\n  display: flex;\n  justify-content: space-between;\n  margin: 16px 0 0 230px;\n  font-size: 11px;\n  color: var(\n    --color-muted-foreground,\n    var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)))\n  );\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-tick-mobile-extra {\n    display: none;\n  }\n  .hm-root .hm-y-axis {\n    width: 42px;\n    font-size: 10px;\n  }\n  .hm-root .hm-x-axis {\n    font-size: 10px;\n  }\n  .hm-root .hm-gantt-row {\n    height: auto;\n  }\n  .hm-root .hm-gantt-axis {\n    margin-left: 0;\n    gap: 5px;\n    font-size: 9px;\n  }\n  .hm-root .hm-gantt-axis span:nth-child(2) {\n    display: none;\n  }\n}\n.hm-root .hm-static {\n  cursor: default;\n}\n.hm-root .hm-static small {\n  display: block;\n  margin-top: 6px;\n  font-size: 12px;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-zoom {\n  align-items: center;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-zoom > span {\n  margin-right: auto;\n}\n.hm-root .hm-tabs {\n  flex-wrap: nowrap;\n  overflow-x: auto;\n  padding-bottom: 0;\n}\n.hm-root .hm-tabs button {\n  flex: none;\n  border-radius: 0;\n  border-bottom: 2px solid transparent;\n}\n.hm-root .hm-tabs button[aria-selected=\"true\"] {\n  background: transparent;\n  color: inherit;\n  border-bottom-color: var(--ui-text-primary, var(--midground, var(--foreground)));\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-period {\n    display: flex;\n    flex-wrap: wrap;\n  }\n}\n.hm-root .hm-figures {\n  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-figure:hover would reorder it against .hm-box (equal specificity, shared property) */\n.hm-root .hm-figure {\n  min-height: 100px;\n  padding: 12px;\n  gap: 4px;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-figure > span {\n  font-size: 12px;\n  font-weight: 400;\n}\n.hm-root .hm-figure strong {\n  font-size: 22px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: normal;\n}\n.hm-root .hm-expand {\n  min-height: 44px;\n  padding: 8px 14px;\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 7px;\n  background: transparent;\n}\n.hm-root .hm-tooltip {\n  position: fixed;\n  z-index: 1000;\n  pointer-events: none;\n  max-width: min(320px, 90vw);\n  padding: 8px;\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 7px;\n  background: var(--ui-bg-elevated, var(--portal-page-background, var(--background)));\n  color: var(--ui-text-primary, var(--midground, var(--foreground)));\n  font-size: 12px;\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-tooltip[hidden] {\n  display: none;\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-figures {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-tabs {\n    flex-wrap: wrap;\n    overflow-x: visible;\n  }\n}\n.hm-root .hm-hover-band {\n  fill: transparent;\n  pointer-events: all;\n}\n.hm-root .hm-hover-band:hover {\n  fill: var(--ui-text-primary, var(--midground, var(--foreground)));\n  fill-opacity: 0.13;\n}\n.hm-root .hm-model-fill-0 {\n  fill: var(--hm-model-0);\n}\n.hm-root .hm-model-fill-1 {\n  fill: var(--hm-model-1);\n}\n.hm-root .hm-model-fill-2 {\n  fill: var(--hm-model-2);\n}\n.hm-root .hm-model-fill-3 {\n  fill: var(--hm-model-3);\n}\n.hm-root .hm-model-fill-4 {\n  fill: var(--hm-model-4);\n}\n.hm-root .hm-model-fill-5 {\n  fill: var(--hm-model-5);\n}\n.hm-root .hm-model-legend button {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 44px;\n  padding: 6px 10px;\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 7px;\n  background: var(--ui-bg-elevated, var(--color-card, var(--background)));\n}\n.hm-root .hm-model-legend button[aria-pressed=\"false\"] {\n  opacity: 0.5;\n  text-decoration: line-through;\n}\n.hm-root .hm-zoom {\n  padding: 10px;\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 9px;\n  background: var(--ui-bg-elevated, var(--color-card, var(--background)));\n}\n.hm-root .hm-zoom .hm-period {\n  margin: 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n}\n.hm-root .hm-zoom button {\n  background: var(--ui-bg-card, var(--color-card, var(--background)));\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n}\n.hm-root .hm-zoom button[aria-pressed=\"true\"] {\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n  color: var(--portal-page-background, var(--background));\n}\n.hm-root .hm-gantt-controls {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 12px;\n  margin: 12px 0;\n}\n.hm-root .hm-gantt-controls label {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n.hm-root .hm-gantt-controls input,\n.hm-root .hm-gantt-controls select {\n  min-height: 44px;\n  max-width: 100%;\n  font: inherit;\n  color: inherit;\n  background: var(--ui-bg-elevated, var(--color-card, var(--background)));\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 7px;\n  padding: 8px;\n}\n.hm-root .hm-gantt-row:hover {\n  background: var(--ui-bg-elevated, var(--color-card, var(--background)));\n}\n.hm-root .hm-gantt-track {\n  min-height: 18px;\n}\n.hm-root .hm-gantt-controls + p {\n  overflow-wrap: anywhere;\n}\n.hm-root .hm-tooltip {\n  max-width: min(360px, calc(100vw - 16px));\n  max-height: calc(100dvh - 16px);\n  overflow: hidden;\n  line-height: 1.4;\n}\n.hm-root .hm-tip-head {\n  font-weight: bold;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.hm-root .hm-tip-line,\n.hm-root .hm-tip-more {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.hm-root .hm-tip-more {\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root button:focus-visible {\n  outline: 2px solid var(--midground, var(--midground-base));\n  outline-offset: 2px;\n}\n.hm-root .hm-table button[aria-pressed=\"true\"] {\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n  color: var(--portal-page-background, var(--background));\n}\n.hm-root .hm-task-bar {\n  display: grid;\n  grid-template-columns: minmax(150px, 1fr) minmax(100px, 2fr) auto;\n  gap: 12px;\n  align-items: center;\n  padding: 12px 0;\n  border-bottom: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n}\n.hm-root .hm-task-bar small {\n  display: block;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-task-track {\n  display: flex;\n  height: 12px;\n  overflow: hidden;\n  border-radius: 4px;\n  background: color-mix(in srgb, var(--midground, var(--foreground)) 12%, transparent);\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-model-legend button (equal specificity, shared property) */\n.hm-root .hm-task-track span {\n  background: var(--ui-accent, var(--midground, var(--foreground)));\n}\n.hm-root .hm-task-track .hm-task-sub {\n  background: repeating-linear-gradient(\n    45deg,\n    var(--ui-accent, var(--midground, var(--foreground))) 0 3px,\n    transparent 3px 6px\n  );\n}\n.hm-root #hm-subagent-tasks details {\n  margin-top: 16px;\n}\n@container hm (max-width: 600px) {\n  .hm-root .hm-task-bar {\n    grid-template-columns: 1fr auto;\n  }\n  .hm-root .hm-task-track {\n    grid-column: 1 / -1;\n    grid-row: 2;\n  }\n}\n.hm-root .hm-dots {\n  position: relative;\n}\n.hm-root .hm-dots-probe {\n  position: absolute;\n  width: 0;\n  height: 0;\n  overflow: hidden;\n}\n.hm-root .hm-dots-ring {\n  fill: var(--ui-text-primary, var(--midground, var(--foreground)));\n}\n.hm-root .hm-dots-canvas {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  pointer-events: none;\n}\n.hm-root .hm-tip-mark {\n  font-weight: 600;\n}\n.hm-root .hm-wrap {\n  width: 100%;\n  padding: 8px clamp(16px, 2cqi, 32px) 72px;\n}\n.hm-root input:focus-visible {\n  outline: 2px solid var(--dt-primary-solid, var(--ui-accent, var(--midground, var(--foreground))));\n  outline-offset: 2px;\n}\n@container hm (max-width: 760px) {\n  .hm-root .hm-wrap {\n    padding: 24px 4px 72px;\n  }\n  .hm-root .hm-mobile-hidden {\n    display: none;\n  }\n} /* Compact views */\n.hm-root .hm-wrap {\n  margin: 0;\n  padding: 0 12px 48px;\n  min-width: 0;\n}\n.hm-root .hm-header {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  flex-wrap: wrap;\n  margin: 0;\n  padding: 0;\n  min-height: 44px;\n}\n.hm-root .hm-header h1 {\n  font-size: 22px;\n  line-height: 1.2;\n  margin: 0;\n  white-space: nowrap;\n}\n.hm-root .hm-header button,\n.hm-root .hm-subviews button,\n.hm-root .hm-task-filters button,\n.hm-root .hm-task-filters select,\n.hm-root .hm-task-filters input {\n  min-height: 32px;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-zoom .hm-period would reorder it against .hm-gantt-controls (equal specificity, shared property) */\n.hm-root .hm-period {\n  display: flex;\n  gap: 3px;\n  margin: 0;\n  padding: 0;\n}\n.hm-root .hm-period button,\n.hm-root .hm-subviews button,\n.hm-root .hm-task-filters button,\n.hm-root .hm-task-filters select,\n.hm-root .hm-task-filters input,\n.hm-root .hm-zoom button {\n  font: inherit;\n  color: inherit;\n  background: var(--ui-bg-card, var(--color-card, var(--background)));\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 6px;\n  padding: 5px 9px;\n}\n.hm-root .hm-period button[aria-pressed=\"true\"],\n.hm-root .hm-subviews button[aria-pressed=\"true\"] {\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n  color: var(--portal-page-background, var(--color-card, var(--background)));\n}\n.hm-root .hm-updated {\n  font-size: 12px;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n  white-space: nowrap;\n}\n.hm-root .hm-tabs {\n  margin: 4px 0 8px;\n  gap: 3px;\n  max-width: 100%;\n  overflow-x: auto;\n  flex-wrap: nowrap;\n}\n.hm-root .hm-tabs button {\n  min-height: 36px;\n  padding: 6px 12px;\n  white-space: nowrap;\n}\n.hm-root .hm-panel {\n  min-width: 0;\n  padding: 0;\n}\n.hm-root .hm-panel > h2 {\n  font-size: 22px;\n  margin: 8px 0 3px;\n}\n.hm-root .hm-answer {\n  margin: 0 0 10px;\n  color: var(--ui-text-secondary, var(--color-text-secondary, var(--muted-foreground)));\n}\n.hm-root .hm-subviews {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin: 8px 0 12px;\n}\n.hm-root .hm-mobile-project {\n  display: none;\n}\n.hm-root .hm-lead-list {\n  padding-left: 24px;\n}\n.hm-root .hm-lead-list li {\n  padding: 8px 0;\n  border-bottom: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n}\n.hm-root .hm-lead-list p {\n  margin: 4px 0;\n}\n.hm-root .hm-task-filters {\n  display: flex;\n  gap: 8px;\n  flex-wrap: wrap;\n  margin: 12px 0;\n}\n.hm-root .hm-task-filters label {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 110px;\n}\n.hm-root .hm-task-filters input {\n  max-width: 180px;\n}\n.hm-root .hm-task-filters select {\n  max-width: 170px;\n}\n.hm-root .hm-hours {\n  height: 160px;\n  display: flex;\n  gap: 3px;\n  align-items: stretch;\n}\n.hm-root .hm-hours > div {\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  justify-content: end;\n  min-width: 0;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-hours span {\n  display: block;\n  min-height: 2px;\n  background: var(--ui-text-primary, var(--midground, var(--foreground)));\n}\n.hm-root .hm-hours small {\n  font-size: 10px;\n  white-space: nowrap;\n  height: 20px;\n}\n.hm-root .hm-zoom {\n  display: flex;\n  gap: 6px;\n  flex-wrap: wrap;\n  margin: 8px 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n}\n.hm-root .hm-panel .hm-section {\n  margin: 8px 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n}\n.hm-root .hm-panel > div > h2 {\n  font-size: 22px;\n  margin: 8px 0 3px;\n}\n.hm-root .hm-panel > div > div > h2,\n.hm-root .hm-panel .hm-section > h2,\n.hm-root .hm-panel .hm-section > div > h2 {\n  font-size: 16px;\n  margin: 8px 0;\n}\n.hm-root .hm-panel .hm-plot {\n  margin: 10px 8px 16px 0;\n}\n.hm-root .hm-panel .hm-plot-area,\n.hm-root .hm-panel .hm-y-axis {\n  height: 150px;\n}\n.hm-root .hm-how {\n  margin-top: 20px;\n}\n.hm-root .hm-panel .hm-figures {\n  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));\n  gap: 8px;\n}\n@container hm (min-width: 641px) {\n  .hm-root .hm-panel .hm-figures:has(> :nth-child(6)) {\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n  }\n}\n.hm-root .hm-panel .hm-figure {\n  min-height: 78px;\n}\n.hm-root :focus-visible {\n  outline: 2px solid var(--ui-text-primary, var(--midground, var(--foreground)));\n  outline-offset: 2px;\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-mobile-project {\n    display: block;\n    margin-bottom: 10px;\n  }\n  .hm-root .hm-mobile-project > summary {\n    min-height: 44px;\n    padding: 10px;\n    border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n    border-radius: 6px;\n  }\n  .hm-root .hm-wrap {\n    padding: 0 2px 40px;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-header {\n    gap: 6px;\n  }\n  .hm-root .hm-header button,\n  .hm-root .hm-subviews button,\n  .hm-root .hm-task-filters button,\n  .hm-root .hm-task-filters select,\n  .hm-root .hm-task-filters input {\n    min-height: 44px;\n  }\n  .hm-root .hm-tabs {\n    flex-wrap: nowrap;\n    overflow-x: auto;\n  }\n  .hm-root .hm-tabs button {\n    min-height: 44px;\n  }\n  .hm-root .hm-task-filters label {\n    flex: 1 1 40%;\n    min-width: 0;\n  }\n  .hm-root .hm-task-filters input,\n  .hm-root .hm-task-filters select {\n    max-width: none;\n    width: 100%;\n  }\n  .hm-root .hm-panel .hm-figures {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n}\n@container hm (min-width: 901px) {\n  .hm-root .hm-panel .hm-table {\n    display: table;\n    table-layout: auto;\n    width: 100%;\n    font-size: 12px;\n  }\n  .hm-root .hm-panel .hm-table thead {\n    display: table-header-group;\n  }\n  .hm-root .hm-panel .hm-table tbody {\n    display: table-row-group;\n    width: auto;\n  }\n  .hm-root .hm-panel .hm-table tr {\n    display: table-row;\n    width: auto;\n    border: 0;\n    margin: 0;\n    padding: 0;\n  }\n  .hm-root .hm-panel .hm-table th,\n  .hm-root .hm-panel .hm-table td {\n    display: table-cell;\n    width: auto;\n    min-width: 0;\n    padding: 6px 4px;\n    white-space: normal;\n    overflow-wrap: break-word;\n    border-bottom: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  }\n  .hm-root .hm-panel .hm-table td:before {\n    content: none;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-panel .hm-table tr {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 4px 8px;\n    padding: 8px;\n    margin-bottom: 6px;\n  }\n  .hm-root .hm-panel .hm-table td {\n    display: block;\n    width: auto;\n    padding: 0;\n    font-size: 12px;\n    line-height: 1.3;\n  }\n  .hm-root .hm-panel .hm-table td:before {\n    display: block;\n    font-size: 10px;\n  }\n  .hm-root .hm-panel .hm-table td:first-child {\n    grid-column: 1 / -1;\n  }\n}\n/* Keep project names and table labels legible in both themes. */\n.hm-root .hm-header > button {\n  color: inherit;\n  background: var(--ui-bg-card, var(--color-card, var(--background)));\n  border: 1px solid var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  border-radius: 6px;\n  padding: 5px 9px;\n}\n@container hm (min-width: 901px) {\n  .hm-root .hm-panel .hm-table th:first-child,\n  .hm-root .hm-panel .hm-table td:first-child {\n    width: 24%;\n    overflow-wrap: normal;\n    word-break: normal;\n  }\n  .hm-root .hm-panel .hm-table th:not(:first-child),\n  .hm-root .hm-panel .hm-table td:not(:first-child) {\n    overflow-wrap: break-word;\n    word-break: normal;\n  }\n  .hm-root .hm-panel .hm-table svg {\n    max-width: 100%;\n    height: auto;\n  }\n}\n.hm-root .hm-session-icon,\n.hm-root .hm-table .hm-session-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  min-height: 0;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  cursor: pointer;\n}\n.hm-root .hm-session-cell {\n  width: 36px;\n  min-width: 36px;\n  text-align: center;\n}\n/* Shared readable signals, using only host theme colours. */\n.hm-root {\n  --hm-text: var(--ui-text-primary, var(--midground, var(--foreground)));\n  --hm-soft: var(\n    --ui-text-secondary,\n    var(--color-text-secondary, var(--color-muted-foreground, var(--midground, var(--foreground))))\n  );\n  --hm-card: var(--ui-bg-card, var(--color-card, var(--background)));\n  --hm-line: var(--ui-stroke-secondary, var(--color-border, var(--border)));\n  --hm-accent: color-mix(\n    in srgb,\n    var(--ui-accent, var(--color-primary, var(--hm-text))) 82%,\n    var(--hm-text)\n  );\n  --hm-green: color-mix(\n    in srgb,\n    var(--ui-green, var(--color-success, var(--hm-text))) 72%,\n    var(--hm-text)\n  );\n  --hm-yellow: color-mix(\n    in srgb,\n    var(--ui-yellow, var(--color-warning, var(--hm-text))) 72%,\n    var(--hm-text)\n  );\n  --hm-purple: color-mix(\n    in srgb,\n    var(\n        --ui-purple,\n        color-mix(\n          in srgb,\n          var(--color-primary, var(--hm-text)) 60%,\n          var(--color-destructive, var(--hm-text))\n        )\n      )\n      78%,\n    var(--hm-text)\n  );\n  --hm-red: color-mix(\n    in srgb,\n    var(--ui-red, var(--color-destructive, var(--hm-text))) 82%,\n    var(--hm-text)\n  );\n  --hm-level-simple: var(--hm-green);\n  --hm-level-medium: var(--hm-yellow);\n  --hm-level-hard: var(--hm-purple);\n  --hm-model-3: var(--color-destructive, var(--ui-danger, var(--dt-destructive, var(--hm-text))));\n}\n.hm-root .hm-sr {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  overflow: hidden;\n  clip-path: inset(50%);\n  white-space: nowrap;\n}\n.hm-root .hm-level {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-weight: 600;\n  background: transparent;\n  color: var(--hm-text);\n}\n.hm-root .hm-level-simple.hm-level {\n  color: var(--hm-level-simple);\n}\n.hm-root .hm-level-medium.hm-level {\n  color: var(--hm-level-medium);\n}\n.hm-root .hm-level-hard.hm-level {\n  color: var(--hm-level-hard);\n}\n.hm-root .hm-level svg {\n  flex: none;\n}\n.hm-root .hm-level-legend {\n  margin: 8px 0;\n  font-size: 12px;\n  gap: 8px 12px;\n}\n.hm-root .hm-level-legend .hm-level {\n  font-size: 12px;\n}\n.hm-root .hm-tabs button {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--hm-soft);\n}\n.hm-root .hm-tabs button[aria-selected=\"true\"] {\n  color: var(--hm-text);\n  border-bottom-color: var(--hm-accent);\n}\n.hm-root .hm-icon {\n  flex: none;\n}\n.hm-root .hm-badge {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-width: 22px;\n  height: 22px;\n  padding: 0 6px;\n  border-radius: 20px;\n  background: var(--hm-accent);\n  color: var(--background-base, var(--background));\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-lead-list {\n  list-style: none;\n  padding: 0;\n  display: grid;\n  gap: 10px;\n}\n.hm-root .hm-lead-list li {\n  display: grid;\n  grid-template-columns: auto minmax(0, 1fr) auto;\n  gap: 12px;\n  align-items: start;\n  padding: 14px;\n  border: 1px solid var(--hm-line);\n  border-radius: 9px;\n  background: var(--hm-card);\n}\n.hm-root .hm-lead-icon {\n  display: grid;\n  place-items: center;\n  width: 36px;\n  height: 36px;\n  border-radius: 8px;\n  color: var(--hm-accent);\n  background: color-mix(in srgb, var(--hm-accent) 15%, transparent);\n}\n.hm-root .hm-task-filters {\n  align-items: end;\n}\n.hm-root .hm-task-filters label {\n  align-self: stretch;\n  justify-content: end;\n}\n.hm-root .hm-task-filters input,\n.hm-root .hm-task-filters select {\n  height: 44px;\n}\n.hm-root .hm-expand {\n  margin-top: 12px;\n}\n.hm-root .hm-table th {\n  text-transform: none;\n  letter-spacing: normal;\n  font-size: 12px;\n}\n.hm-root .hm-table .hm-sort {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  font: inherit;\n  text-align: inherit;\n  min-height: 36px;\n}\n.hm-root .hm-number {\n  text-align: right;\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-sortbar {\n  display: none;\n  align-items: end;\n  gap: 8px;\n  margin: 12px 0;\n}\n.hm-root .hm-sortbar label {\n  flex: 1;\n  font-size: 12px;\n}\n.hm-root .hm-sortbar select {\n  display: block;\n  width: 100%;\n  margin-top: 3px;\n}\n.hm-root .hm-sortbar select,\n.hm-root .hm-sortbar button {\n  font: inherit;\n  color: inherit;\n  min-height: 44px;\n  padding: 6px 9px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n}\n.hm-root .hm-meter {\n  display: block;\n  width: 100%;\n  height: 4px;\n  margin-top: 5px;\n  overflow: hidden;\n  background: color-mix(in srgb, var(--hm-text) 12%, transparent);\n  border-radius: 4px;\n}\n.hm-root .hm-meter i {\n  display: block;\n  height: 100%;\n  background: var(--hm-accent);\n  border-radius: 4px;\n}\n.hm-root .hm-costcell {\n  display: block;\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-model-name {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n.hm-root .hm-chip {\n  width: 10px;\n  height: 10px;\n  border-radius: 2px;\n  flex: none;\n}\n.hm-root .hm-chip-0 {\n  background: var(--hm-model-0);\n}\n.hm-root .hm-chip-1 {\n  background: var(--hm-model-1);\n}\n.hm-root .hm-chip-2 {\n  background: var(--hm-model-2);\n}\n.hm-root .hm-chip-3 {\n  background: var(--hm-model-3);\n}\n.hm-root .hm-chip-4 {\n  background: var(--hm-model-4);\n}\n.hm-root .hm-chip-5 {\n  background: var(--hm-model-5);\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-sortbar {\n    display: flex;\n  }\n  .hm-root .hm-panel .hm-table .hm-number {\n    text-align: left;\n  }\n  .hm-root .hm-panel .hm-table td:before {\n    text-transform: none;\n    font-size: 12px;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-lead-list li {\n    grid-template-columns: auto minmax(0, 1fr);\n  }\n}\n.hm-root .hm-sort svg {\n  flex: none;\n}\n.hm-root th.hm-number .hm-sort {\n  justify-content: flex-end;\n}\n.hm-root .hm-level-legend .hm-level > span:not(.hm-sr) {\n  color: var(--hm-text);\n}\n.hm-root .hm-calendar {\n  container-type: inline-size;\n  margin: 12px 0;\n}\n.hm-root .hm-cal-summary {\n  margin-bottom: 10px;\n  font-size: 13px;\n}\n.hm-root .hm-cal-band {\n  display: flex;\n  gap: 4px;\n  margin: 0 0 12px;\n}\n.hm-root .hm-cal-weekdays {\n  flex: none;\n  width: 30px;\n  display: grid;\n  grid-template-rows: 17px repeat(7, 1fr);\n  gap: 3px;\n  align-items: center;\n  font-size: 11px;\n  color: var(--hm-soft);\n}\n.hm-root .hm-cal-weekdays:before {\n  content: \"\";\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-cal-weekdays span {\n  line-height: 1;\n}\n.hm-root .hm-cal-weeks {\n  display: flex;\n  flex: 1;\n  gap: 3px;\n  min-width: 0;\n}\n.hm-root .hm-cal-column {\n  flex: 1;\n  min-width: 0;\n}\n.hm-root .hm-cal-month {\n  display: block;\n  height: 20px;\n  white-space: nowrap;\n  font-size: 11px;\n  color: var(--hm-soft);\n}\n.hm-root .hm-cal-week {\n  display: grid;\n  grid-template-rows: repeat(7, 1fr);\n  gap: 3px;\n}\n.hm-root .hm-cal-cell,\n.hm-root .hm-cal-swatch {\n  display: block;\n  width: 100%;\n  aspect-ratio: 1;\n  border: 1px solid transparent;\n  border-radius: 2px;\n  padding: 0;\n  min-width: 0;\n}\n.hm-root .hm-cal-0 {\n  background: color-mix(in srgb, var(--hm-text) 10%, var(--hm-card));\n}\n.hm-root .hm-cal-1 {\n  background: color-mix(in srgb, var(--hm-accent) 28%, var(--hm-card));\n}\n.hm-root .hm-cal-2 {\n  background: color-mix(in srgb, var(--hm-accent) 48%, var(--hm-card));\n}\n.hm-root .hm-cal-3 {\n  background: color-mix(in srgb, var(--hm-accent) 72%, var(--hm-card));\n}\n.hm-root .hm-cal-4 {\n  background: var(--hm-accent);\n}\n.hm-root .hm-cal-period {\n  border-color: var(--hm-text);\n}\n.hm-root .hm-cal-cell[aria-pressed=\"true\"] {\n  outline: 2px solid var(--hm-accent);\n  outline-offset: 1px;\n}\n.hm-root .hm-cal-legend {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  font-size: 12px;\n  color: var(--hm-soft);\n  flex-wrap: wrap;\n}\n.hm-root .hm-cal-swatch {\n  width: 14px;\n}\n.hm-root .hm-cal-period-key {\n  margin-left: 8px;\n}\n.hm-root .hm-cal-mobile {\n  display: none;\n}\n.hm-root .hm-outside button {\n  min-height: 44px;\n  background: var(--hm-card);\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  padding: 6px 10px;\n}\n@container (max-width: 640px) {\n  .hm-root .hm-cal-wide {\n    display: none;\n  }\n  .hm-root .hm-cal-mobile {\n    display: block;\n  }\n  .hm-root .hm-cal-band {\n    display: flex;\n  }\n  .hm-root .hm-cal-weekdays {\n    display: grid;\n    width: 12px;\n  }\n  .hm-root .hm-cal-weeks {\n    display: grid;\n    grid-auto-flow: column;\n    grid-auto-columns: minmax(0, 1fr);\n    gap: 1px;\n  }\n  .hm-root .hm-cal-week,\n  .hm-root .hm-cal-weekdays {\n    gap: 1px;\n  }\n  .hm-root .hm-cal-weekdays {\n    grid-template-rows: 19px repeat(7, 1fr);\n  }\n  .hm-root .hm-cal-band {\n    gap: 2px;\n  }\n  .hm-root .hm-cal-month {\n    font-size: 10px;\n  }\n}\n/* Loading and state surfaces share the host palette. */\n.hm-root .hm-panel {\n  position: relative;\n}\n.hm-root .hm-busy {\n  position: absolute;\n  top: 0;\n  left: 0;\n  right: 0;\n  height: 3px;\n  overflow: hidden;\n  pointer-events: none;\n}\n.hm-root .hm-busy i {\n  display: block;\n  width: 28%;\n  height: 100%;\n  background: var(--hm-accent);\n}\n.hm-root .hm-stale {\n  opacity: 0.6;\n}\n.hm-root .hm-refresh {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n.hm-root .hm-refreshing svg {\n  animation: hm-spin 1.8s linear infinite;\n}\n@keyframes hm-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.hm-root .hm-loading {\n  margin: 16px 0;\n}\n.hm-root .hm-pending {\n  font-size: 14px;\n  color: var(--hm-text);\n}\n.hm-root .hm-sk {\n  display: block;\n  position: relative;\n  overflow: hidden;\n  flex: none;\n  border-radius: 4px;\n  background: color-mix(in srgb, var(--hm-text) 14%, var(--hm-card));\n}\n.hm-root .hm-glint {\n  position: absolute;\n  inset: 0;\n  width: 45%;\n  background: linear-gradient(\n    90deg,\n    transparent,\n    color-mix(in srgb, var(--hm-text) 18%, transparent),\n    transparent\n  );\n}\n.hm-root .hm-skeleton-row,\n.hm-root .hm-skeleton-card {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  padding: 18px 12px;\n  border-bottom: 1px solid var(--hm-line);\n}\n.hm-root .hm-skeleton-row .hm-sk,\n.hm-root .hm-skeleton-card .hm-sk {\n  flex: 1;\n  min-width: 0;\n}\n.hm-root .hm-skeleton-card {\n  min-height: 90px;\n  margin: 10px 0;\n  border: 1px solid var(--hm-line);\n  border-radius: 9px;\n  background: var(--hm-card);\n}\n.hm-root .hm-dither {\n  display: block;\n  width: 100%;\n  height: 170px;\n  color: var(--hm-accent);\n  background: color-mix(in srgb, var(--hm-accent) 5%, var(--hm-card));\n  border: 1px solid var(--hm-line);\n  border-radius: 8px;\n}\n.hm-root .hm-alert,\n.hm-root .hm-empty {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  margin: 12px 0;\n  padding: 14px;\n  border: 1px solid var(--hm-line);\n  border-radius: 8px;\n  background: var(--hm-card);\n}\n.hm-root .hm-alert {\n  border-color: var(--hm-red);\n}\n.hm-root .hm-alert > .hm-icon {\n  color: var(--hm-red);\n}\n.hm-root .hm-empty > .hm-icon {\n  color: var(--hm-accent);\n}\n.hm-root .hm-alert button,\n.hm-root .hm-empty button {\n  font: inherit;\n  color: inherit;\n  min-height: 44px;\n  padding: 6px 12px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-tabs button (equal specificity, shared property) */\n.hm-root .hm-alert span,\n.hm-root .hm-empty p {\n  flex: 1;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-panel .hm-y-axis would reorder it against .hm-level (equal specificity, shared property) */\n.hm-root .hm-y-axis,\n.hm-root .hm-x-axis,\n.hm-root .hm-gantt-axis,\n.hm-root .hm-hours small,\n.hm-root .hm-cal-weekdays,\n.hm-root .hm-cal-month {\n  font-size: 12px;\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-alert,\n  .hm-root .hm-empty {\n    flex-wrap: wrap;\n  }\n  .hm-root .hm-empty p {\n    flex: 1 1 calc(100% - 40px);\n  }\n  .hm-root .hm-empty button,\n  .hm-root .hm-alert button {\n    margin-left: 30px;\n  }\n  .hm-root .hm-y-axis,\n  .hm-root .hm-x-axis,\n  .hm-root .hm-gantt-axis,\n  .hm-root .hm-cal-month {\n    font-size: 12px;\n  }\n}\n.hm-root .hm-header {\n  justify-content: space-between;\n  align-items: flex-start;\n}\n.hm-root .hm-header-controls {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  flex-wrap: wrap;\n}\n.hm-root .hm-header-controls > button {\n  color: inherit;\n  background: var(--hm-card);\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  padding: 5px 9px;\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-panel .hm-table tr:has(.hm-session-cell) {\n    position: relative;\n  }\n  .hm-root .hm-panel .hm-table td.hm-session-cell {\n    position: absolute;\n    right: 8px;\n    top: 8px;\n    width: auto;\n    min-width: 0;\n    padding: 0;\n  }\n  .hm-root .hm-panel .hm-table td.hm-session-cell:before {\n    content: none;\n  }\n  .hm-root .hm-panel .hm-table tr:has(.hm-session-cell) td:first-child {\n    padding-right: 52px;\n  }\n  .hm-root .hm-task-bar {\n    position: relative;\n    padding-right: 52px;\n  }\n  .hm-root .hm-task-bar > .hm-session-icon {\n    position: absolute;\n    right: 4px;\n    top: 4px;\n  }\n}\n.hm-root .hm-panel .hm-table .hm-group-heading th {\n  width: auto;\n  padding: 12px 4px 6px;\n  text-align: left;\n  color: var(--hm-text);\n  font-size: 13px;\n  border-bottom: 1px solid var(--hm-line);\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-panel .hm-table .hm-group-heading {\n    display: block;\n    border: 0;\n    margin: 0;\n    padding: 0;\n  }\n  .hm-root .hm-panel .hm-table .hm-group-heading th {\n    display: block;\n    width: 100%;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-header-controls {\n    flex: 1 1 100%;\n    justify-content: flex-start;\n  }\n  .hm-root .hm-header-controls .hm-refresh {\n    margin-left: auto;\n  }\n  .hm-root .hm-header-controls .hm-updated {\n    flex-basis: 100%;\n  }\n  .hm-root .hm-period {\n    margin: 0;\n  }\n  .hm-root .hm-session-icon,\n  .hm-root .hm-table .hm-session-icon {\n    width: 44px;\n    height: 44px;\n  }\n}\n@container hm (min-width: 901px) {\n  .hm-root #hm-subagent-tasks:has(.hm-session-icon) .hm-task-bar {\n    grid-template-columns: minmax(150px, 1fr) minmax(100px, 2fr) auto 28px;\n    min-height: 53px;\n  }\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-task-bar > .hm-session-icon {\n    right: 4px;\n    top: 4px;\n  }\n  .hm-root .hm-panel .hm-table tr:has(.hm-session-cell) td:first-child {\n    min-width: 0;\n  }\n  .hm-root .hm-task-bar > div:first-child {\n    min-width: 0;\n  }\n}\n/* The four views fit a phone: pictogram above its name, nothing to scroll. */\n@container hm (max-width: 640px) {\n  .hm-root .hm-tabs {\n    gap: 0;\n    overflow-x: visible;\n  }\n  .hm-root .hm-tabs button {\n    position: relative;\n    flex: 1 1 auto;\n    min-width: 0;\n    flex-direction: column;\n    justify-content: center;\n    gap: 3px;\n    padding: 6px 2px;\n    min-height: 52px;\n    font-size: 13px;\n  }\n  .hm-root .hm-tabs .hm-badge {\n    position: absolute;\n    top: 2px;\n    left: calc(50% + 10px);\n  }\n}\n/* Project column: same layout as the Pilotage plugin. */\n.hm-root {\n  --hm-mono: var(--theme-font-mono, var(--font-mono, ui-monospace, monospace));\n}\n.hm-root .hm-frame {\n  container: hm / inline-size;\n}\n.hm-root .hm-layout {\n  display: grid;\n  grid-template-columns: clamp(260px, 22cqi, 320px) minmax(0, 1fr);\n  align-items: start;\n}\n.hm-root .hm-desktop-project {\n  position: sticky;\n  top: 0;\n}\n.hm-root .hm-rack {\n  height: var(--hm-pane-h, auto);\n  overflow-y: auto;\n  scrollbar-width: thin;\n  padding: 20px 16px 16px;\n  border-right: 1px solid var(--hm-line);\n}\n.hm-root .hm-rack h1 {\n  font-size: 30px;\n}\n.hm-root .hm-version {\n  display: inline-block;\n  margin-left: 8px;\n  vertical-align: middle;\n  padding: 1px 6px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  color: var(--hm-soft);\n  font-size: 12px;\n  font-weight: 400;\n  letter-spacing: normal;\n  white-space: nowrap;\n}\n.hm-root .hm-rack-search {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  height: 36px;\n  margin: 12px 0 16px;\n  padding: 0 10px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  cursor: text;\n}\n.hm-root .hm-rack-search .hm-icon {\n  color: var(--hm-soft);\n}\n.hm-root .hm-rack-search input {\n  flex: 1 1 0;\n  width: 0;\n  height: 100%;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n}\n.hm-root .hm-rack-search input:focus-visible {\n  outline: none;\n}\n.hm-root .hm-rack-search kbd {\n  color: var(--hm-soft);\n  font-size: 12px;\n  white-space: nowrap;\n  border: 1px solid var(--hm-line);\n  border-radius: 4px;\n  padding: 1px 6px;\n}\n.hm-root .hm-rack-search:hover,\n.hm-root .hm-rack-search:focus-within {\n  border-color: var(--hm-accent);\n}\n.hm-root .hm-rack-search:focus-within {\n  box-shadow: 0 0 0 2px var(--hm-accent);\n}\n.hm-root .hm-strip {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  gap: 3px 10px;\n  align-items: baseline;\n  width: 100%;\n  min-height: 48px;\n  padding: 7px 10px 7px 12px;\n  border: 0;\n  border-left: 3px solid transparent;\n  border-bottom: 1px solid var(--hm-line);\n  background: transparent;\n  text-align: left;\n}\n.hm-root .hm-strip:hover {\n  background: var(--hm-card);\n}\n.hm-root .hm-strip[aria-current=\"page\"] {\n  border-left-color: var(--hm-accent);\n  background:\n    var(--hm-card)\n    radial-gradient(color-mix(in srgb, var(--hm-text) 14%, transparent) 1px, transparent 1.2px) 0 0\n    / 4px 4px;\n}\n.hm-root .hm-strip strong {\n  font-weight: 600;\n  overflow-wrap: break-word;\n}\n.hm-root .hm-strip > b {\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n.hm-root .hm-strip:focus-visible {\n  outline-offset: -2px;\n}\n.hm-root .hm-level-counts {\n  grid-column: 1 / -1;\n  display: flex;\n  gap: 14px;\n  color: var(--hm-soft);\n  font: 12px / 1.2 var(--hm-mono);\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-level-counts > span {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  white-space: nowrap;\n}\n.hm-root .hm-level-counts b {\n  font-weight: 400;\n}\n.hm-root .hm-level-counts svg {\n  width: 16px;\n  height: 13px;\n}\n.hm-root .hm-level-counts .hm-zero {\n  opacity: 0.6;\n}\n.hm-root .hm-rack-home {\n  padding: 12px;\n  border: 1px solid var(--hm-line);\n  border-left: 3px solid var(--hm-line);\n  border-radius: 9px;\n}\n.hm-root .hm-rack-home > strong,\n.hm-root .hm-rack-home > b {\n  font-size: 19px;\n  font-weight: 600;\n}\n.hm-root .hm-rack-home > b {\n  color: var(--hm-accent);\n}\n.hm-root .hm-rack-figures {\n  grid-column: 1 / -1;\n  display: grid;\n  grid-template-columns: repeat(3, auto);\n  justify-content: space-between;\n  gap: 8px;\n  margin-top: 6px;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-static small (equal specificity, shared property) */\n.hm-root .hm-rack-figures > span {\n  display: grid;\n}\n.hm-root .hm-rack-figures b {\n  font-size: 20px;\n  font-weight: 600;\n  line-height: 1.1;\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-rack-figures .hm-level {\n  gap: 3px;\n  font-size: 12px;\n  font-weight: 400;\n}\n.hm-root .hm-rack-figures svg {\n  width: 15px;\n  height: 12px;\n}\n.hm-root .hm-rack-title {\n  margin: 18px 0 4px;\n  padding: 0 0 0 12px;\n  color: var(--hm-soft);\n  font: 600 12px / 1.4 var(--hm-mono);\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n}\n.hm-root summary.hm-rack-title {\n  min-height: 36px;\n  margin: 12px 0 0;\n  padding-top: 9px;\n}\n.hm-root summary.hm-rack-title:hover {\n  color: var(--hm-text);\n}\n.hm-root .hm-rack-more {\n  display: none;\n  width: 100%;\n  min-height: 44px;\n  margin-top: 12px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: transparent;\n}\n.hm-root .hm-pane-title {\n  font-size: 22px;\n  font-weight: 600;\n  line-height: 1.4;\n  overflow-wrap: break-word;\n}\n@container hm (min-width: 901px) {\n  .hm-root .hm-wrap {\n    padding: 16px 24px 48px;\n  }\n  .hm-root .hm-header h1 {\n    display: none;\n  }\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-layout {\n    display: block;\n    padding: 8px;\n  }\n  .hm-root .hm-desktop-project,\n  .hm-root .hm-pane-title {\n    display: none;\n  }\n  .hm-root .hm-rack {\n    height: auto;\n    overflow: visible;\n    padding: 0 0 8px;\n    border: 0;\n  }\n  .hm-root .hm-strip {\n    min-height: 52px;\n  }\n  .hm-root .hm-rack-search {\n    height: 44px;\n  }\n  .hm-root .hm-rack-search kbd {\n    display: none;\n  }\n  .hm-root summary.hm-rack-title {\n    min-height: 44px;\n    padding-top: 13px;\n  }\n  .hm-root .hm-mobile-hidden {\n    display: none;\n  }\n  .hm-root .hm-rack-more {\n    display: block;\n  }\n}\n/* Findings: text on the left, amount and actions on the right. */\n.hm-root .hm-lead-content small,\n.hm-root .hm-lead-gain small {\n  display: block;\n  color: var(--hm-soft);\n  font-size: 12px;\n  font-weight: 500;\n}\n.hm-root .hm-lead-content strong {\n  display: block;\n}\n.hm-root .hm-lead-content strong > .hm-level {\n  vertical-align: middle;\n  margin-right: 4px;\n}\n.hm-root .hm-lead-content small:not(:first-child) {\n  margin-top: 8px;\n}\n.hm-root .hm-lead-content p {\n  margin: 0;\n}\n.hm-root .hm-lead-gain {\n  display: grid;\n  grid-template-columns: auto auto;\n  align-items: baseline;\n  justify-content: end;\n  gap: 0 8px;\n  text-align: right;\n  color: var(--hm-soft);\n  font-size: 12px;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-lead-content small:not(:first-child) would reorder it against .hm-lead-gain (equal specificity, shared property) */\n.hm-root .hm-lead-gain small,\n.hm-root .hm-lead-actions {\n  grid-column: 1 / -1;\n}\n.hm-root .hm-lead-gain > strong {\n  color: var(--hm-text);\n  font-size: 22px;\n  line-height: 1.3;\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-lead-gain > span:only-of-type:nth-child(2) {\n  grid-column: 1 / -1;\n}\n.hm-root .hm-lead-actions {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  margin-top: 8px;\n}\n.hm-root .hm-lead-actions > button,\n.hm-root .hm-dialog button {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 30px;\n  padding: 3px 10px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  color: var(--hm-text);\n  font: inherit;\n  white-space: nowrap;\n}\n.hm-root .hm-lead-actions > button:hover,\n.hm-root .hm-dialog button:hover {\n  border-color: var(--hm-text);\n}\n.hm-root .hm-lead-actions > .hm-primary,\n.hm-root .hm-dialog .hm-primary {\n  border-color: var(--hm-text);\n  background: var(--hm-text);\n  color: var(--background-base, var(--background));\n}\n.hm-root .hm-fix {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  white-space: nowrap;\n}\n.hm-root .hm-card-id,\n.hm-root .hm-table .hm-card-id {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n  height: 24px;\n  min-height: 0;\n  padding: 2px 6px;\n  border: 1px solid var(--hm-line);\n  border-radius: 4px;\n  background: transparent;\n  color: var(--hm-soft);\n  font: 12px / 1 var(--hm-mono);\n  cursor: copy;\n  white-space: nowrap;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-task-filters label (equal specificity, shared property) */\n.hm-root .hm-card-id span {\n  min-width: 6ch;\n  text-align: left;\n}\n.hm-root .hm-card-id svg {\n  width: 12px;\n  height: 12px;\n}\n.hm-root .hm-card-id:hover {\n  color: var(--hm-accent);\n  border-color: var(--hm-accent);\n}\n.hm-root .hm-card-id.copied {\n  color: var(--hm-green);\n  border-color: var(--hm-green);\n}\n.hm-root .hm-fix-status {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  color: var(--hm-soft);\n  font-size: 13px;\n}\n.hm-root .hm-fix-status svg {\n  width: 14px;\n  height: 14px;\n}\n.hm-root .hm-fix-done svg {\n  color: var(--hm-green);\n}\n.hm-root .hm-fix-running svg {\n  color: var(--hm-accent);\n}\n/* biome-ignore-start lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-tick-extra (equal specificity, shared property) */\n.hm-root .hm-task-line,\n.hm-root .hm-gantt-row > span {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n/* biome-ignore-end lint/style/noDescendingSpecificity: end of range */\n.hm-root .hm-task-line .hm-task-label,\n.hm-root .hm-gantt-title {\n  flex: 1;\n  min-width: 0;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-x-axis span:first-child would reorder it against .hm-gantt-controls + p (equal specificity, shared property) */\n.hm-root .hm-gantt-row > span {\n  overflow: visible;\n}\n.hm-root .hm-gantt-title {\n  display: block;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n@container hm (min-width: 641px) {\n  .hm-root .hm-task-line {\n    min-height: 3em;\n  }\n  .hm-root .hm-gantt-row {\n    grid-template-columns: minmax(0, 280px) minmax(0, 1fr);\n  }\n  .hm-root .hm-gantt-axis {\n    margin-left: 290px;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-fix .hm-card-id {\n    height: 44px;\n  }\n  .hm-root .hm-task-line .hm-card-id,\n  .hm-root .hm-gantt-row .hm-card-id {\n    z-index: 2;\n    margin-block: -5px;\n  }\n  .hm-root .hm-task-line .hm-card-id::after,\n  .hm-root .hm-gantt-row .hm-card-id::after {\n    content: \"\";\n    position: absolute;\n    inset: -11px 0;\n  }\n}\n.hm-root .hm-dialog {\n  width: min(680px, calc(100vw - 32px));\n  max-height: min(760px, calc(100dvh - 32px));\n  margin: auto;\n  padding: 20px;\n  border: 1px solid var(--hm-line);\n  border-radius: 12px;\n  background: var(--background-base, var(--background, Canvas));\n  color: var(--hm-text);\n  font-size: 14px;\n  text-align: left;\n}\n.hm-root .hm-dialog[open] {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n}\n.hm-root .hm-dialog::backdrop {\n  background: rgb(0 0 0 / 0.55);\n}\n.hm-root .hm-dialog h3 {\n  margin: 0;\n  font-size: 19px;\n}\n.hm-root .hm-dialog-body {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  gap: 12px;\n  min-height: 0;\n}\n.hm-root .hm-dialog dl {\n  display: grid;\n  grid-template-columns: auto minmax(0, 1fr);\n  gap: 4px 12px;\n  margin: 0;\n}\n.hm-root .hm-dialog dt,\n.hm-root .hm-dialog label {\n  color: var(--hm-soft);\n}\n.hm-root .hm-dialog dd {\n  margin: 0;\n  overflow-wrap: break-word;\n}\n.hm-root .hm-dialog label {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n.hm-root .hm-dialog select {\n  flex: 1;\n  min-height: 36px;\n  padding: 4px 8px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  color: var(--hm-text);\n  font: inherit;\n}\n.hm-root .hm-dialog pre {\n  flex: 1 1 auto;\n  min-height: 120px;\n  margin: 0;\n  padding: 12px;\n  overflow: auto;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  font: inherit;\n  font-size: 13px;\n  white-space: pre-wrap;\n  overflow-wrap: break-word;\n  user-select: text;\n}\n.hm-root .hm-dialog-error {\n  color: var(--hm-red);\n}\n.hm-root .hm-dialog-actions {\n  display: flex;\n  flex: none;\n  justify-content: flex-end;\n  gap: 8px;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-lead-actions > button:hover would reorder it against .hm-dialog select (equal specificity, shared property) */\n.hm-root .hm-dialog-actions button {\n  min-height: 36px;\n  padding: 5px 16px;\n}\n.hm-root .hm-dialog button:disabled {\n  opacity: 0.6;\n  cursor: default;\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-lead-gain {\n    grid-column: 1 / -1;\n    grid-template-columns: minmax(0, 1fr) auto;\n    justify-content: stretch;\n    text-align: left;\n  }\n  .hm-root .hm-lead-gain > span:only-of-type:nth-child(2) {\n    grid-column: 1;\n  }\n  .hm-root .hm-lead-gain .hm-lead-actions {\n    grid-column: 2;\n    grid-row: 2 / span 2;\n    align-self: center;\n    margin: 0;\n  }\n  .hm-root .hm-lead-actions > button,\n  .hm-root .hm-dialog button,\n  .hm-root .hm-dialog select {\n    min-height: 44px;\n  }\n  .hm-root .hm-lead-actions a {\n    display: inline-flex;\n    align-items: center;\n    min-height: 44px;\n  }\n  .hm-root .hm-dialog {\n    width: min(680px, calc(100vw - 16px));\n    max-height: calc(100dvh - 16px);\n    padding: 16px;\n  }\n  .hm-root .hm-dialog-actions button {\n    flex: 1;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-lead-gain:has(.hm-fix-blocked) .hm-lead-actions {\n    grid-column: 1 / -1;\n    grid-row: auto;\n    justify-content: flex-start;\n    margin-top: 8px;\n  }\n}\n/* Titles on two lines, one session button at the end of each row. */\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-task-line .hm-task-label would reorder it against .hm-gantt-title (equal specificity, shared property) */\n.hm-root .hm-task-label {\n  display: -webkit-box;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 2;\n  overflow: hidden;\n  overflow-wrap: break-word;\n}\n@container hm (min-width: 901px) {\n  .hm-root .hm-panel .hm-table-sized {\n    table-layout: fixed;\n  }\n  .hm-root .hm-panel .hm-table th.hm-session-cell,\n  .hm-root .hm-panel .hm-table td.hm-session-cell {\n    width: 36px;\n  }\n  .hm-root .hm-panel .hm-table-sized th,\n  .hm-root .hm-panel .hm-table-sized td {\n    vertical-align: middle;\n  }\n}\n/* Too narrow for the fixed column shares: size by content, with the arrow on the sorted column only. */\n@container hm (min-width: 901px) and (max-width: 1199px) {\n  .hm-root .hm-panel .hm-table-sized {\n    table-layout: auto;\n  }\n  .hm-root .hm-table-sized th:not([aria-sort=\"ascending\"], [aria-sort=\"descending\"]) .hm-sort svg {\n    display: none;\n  }\n}\n@container hm (min-width: 641px) {\n  .hm-root .hm-gantt-sessions .hm-gantt-row {\n    grid-template-columns: minmax(0, 280px) minmax(0, 1fr) 28px;\n    height: 28px;\n  }\n  .hm-root .hm-gantt-sessions .hm-gantt-axis {\n    margin-right: 38px;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-gantt-sessions .hm-gantt-row {\n    position: relative;\n    min-height: 44px;\n    padding-right: 52px;\n  }\n  .hm-root .hm-gantt-sessions .hm-session-icon {\n    position: absolute;\n    top: 0;\n    right: 0;\n  }\n  .hm-root .hm-gantt-sessions .hm-gantt-axis {\n    margin-right: 52px;\n  }\n}\n/* Quotas: one block per subscription, bars in the theme's state colours. */\n.hm-root .hm-q-list {\n  display: grid;\n  gap: 10px;\n  margin: 8px 0;\n}\n.hm-root .hm-q-card {\n  border: 1px solid var(--hm-line);\n  border-radius: 9px;\n  background: var(--hm-card);\n}\n.hm-root .hm-q-summary {\n  padding: 8px 14px 12px;\n  cursor: pointer;\n}\n.hm-root .hm-q-card h3,\n.hm-root .hm-q-card h4 {\n  margin: 0;\n  font-size: 16px;\n}\n.hm-root .hm-q-card h4 {\n  font-size: 14px;\n  margin-top: 6px;\n}\n.hm-root .hm-q-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 12px;\n  width: 100%;\n  min-height: 44px;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  text-align: left;\n}\n.hm-root .hm-q-state {\n  font-size: 13px;\n  font-weight: 600;\n  padding: 1px 8px;\n  border: 1px solid currentColor;\n  border-radius: 20px;\n  color: var(--hm-soft);\n}\n.hm-root [data-state=\"ok\"] > .hm-q-summary .hm-q-head .hm-q-state {\n  color: var(--hm-green);\n}\n/* biome-ignore-start lint/style/noDescendingSpecificity: listed with a selector as specific as [data-state=\"ok\"] > .hm-q-summary .hm-q-head .hm-q-state; moving above that rule would swap their order */\n.hm-root [data-state=\"at_risk\"] > .hm-q-summary .hm-q-head .hm-q-state,\n.hm-root [data-state=\"at_risk\"] > .hm-q-window-head .hm-q-state {\n  color: var(--hm-yellow);\n}\n/* biome-ignore-end lint/style/noDescendingSpecificity: end of range */\n/* biome-ignore-start lint/style/noDescendingSpecificity: listed with a selector as specific as [data-state=\"ok\"] > .hm-q-summary .hm-q-head .hm-q-state; moving above that rule would swap their order */\n.hm-root [data-state=\"exhausted\"] > .hm-q-summary .hm-q-head .hm-q-state,\n.hm-root [data-state=\"exhausted\"] > .hm-q-window-head .hm-q-state {\n  color: var(--hm-red);\n}\n/* biome-ignore-end lint/style/noDescendingSpecificity: end of range */\n.hm-root .hm-q-toggle {\n  margin-left: auto;\n  font-size: 13px;\n  text-decoration: underline;\n  text-underline-offset: 3px;\n}\n.hm-root .hm-q-note {\n  font-size: 13px;\n}\n.hm-root .hm-q-window {\n  margin-top: 10px;\n}\n.hm-root .hm-q-window-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 2px 10px;\n}\n.hm-root .hm-q-window-head > :last-child {\n  margin-left: auto;\n}\n.hm-root .hm-q-bar {\n  position: relative;\n  height: 14px;\n  margin: 7px 0 6px;\n  border-radius: 4px;\n  background: color-mix(in srgb, var(--hm-text) 12%, transparent);\n}\n.hm-root .hm-q-nodata {\n  background: transparent;\n  border: 1px dashed var(--hm-soft);\n}\n.hm-root .hm-q-bar i {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n}\n.hm-root .hm-q-used {\n  left: 0;\n  border-radius: 4px;\n  background: var(--hm-accent);\n}\n.hm-root [data-state=\"at_risk\"] > .hm-q-bar .hm-q-used {\n  background: var(--hm-yellow);\n}\n.hm-root [data-state=\"exhausted\"] > .hm-q-bar .hm-q-used {\n  background: var(--hm-red);\n}\n.hm-root .hm-q-reserve {\n  right: 0;\n  border-radius: 0 4px 4px 0;\n  border-left: 1px solid var(--hm-text);\n  background: repeating-linear-gradient(45deg, transparent 0 3px, var(--hm-soft) 3px 5px);\n}\n.hm-root .hm-q-bar .hm-q-forecast {\n  top: -4px;\n  bottom: -4px;\n  width: 3px;\n  margin-left: -2px;\n  background: var(--hm-text);\n  box-shadow: 0 0 0 1px var(--hm-card);\n}\n.hm-root .hm-q-text {\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-q-detail {\n  display: grid;\n  gap: 10px;\n  padding: 12px 14px;\n  border-top: 1px solid var(--hm-line);\n}\n.hm-root .hm-q-estimate-block {\n  display: grid;\n  gap: 6px;\n}\n.hm-root .hm-q-estimates {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  gap: 8px;\n  margin: 0;\n}\n.hm-root .hm-q-estimates > div {\n  padding: 8px 10px;\n  border: 1px solid var(--hm-line);\n  border-radius: 7px;\n}\n.hm-root .hm-q-estimates > .hm-q-basis {\n  border: 2px solid var(--hm-accent);\n}\n.hm-root .hm-q-estimates dt {\n  font-size: 12px;\n  color: var(--hm-soft);\n}\n.hm-root .hm-q-estimates dd {\n  margin: 0;\n  font-size: 18px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-lead-content small:not(:first-child) would reorder it against .hm-lead-gain > strong (equal specificity, shared property) */\n.hm-root .hm-q-estimates small {\n  display: block;\n  font-size: 12px;\n  font-weight: 400;\n}\n.hm-root .hm-q-reserve-form {\n  display: grid;\n  gap: 6px;\n  padding: 10px 0;\n  border-block: 1px solid var(--hm-line);\n}\n.hm-root .hm-q-reserve-form > div {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n/* biome-ignore-start lint/style/noDescendingSpecificity: moving above .hm-rack-search input:focus-visible would reorder it against .hm-rack-search kbd (equal specificity, shared property) */\n.hm-root .hm-q-reserve-form input,\n.hm-root .hm-q-reserve-form button {\n  min-height: 44px;\n  padding: 6px 14px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  color: var(--hm-text);\n  font: inherit;\n}\n/* biome-ignore-end lint/style/noDescendingSpecificity: end of range */\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-rack-search input:focus-visible would reorder it against .hm-level-counts svg (equal specificity, shared property) */\n.hm-root .hm-q-reserve-form input {\n  width: 100px;\n}\n.hm-root .hm-q-reserve-form button[aria-disabled=\"true\"] {\n  opacity: 0.6;\n  cursor: default;\n}\n.hm-root .hm-q-all {\n  margin-top: 14px;\n}\n.hm-root .hm-q-all > summary {\n  min-height: 44px;\n  padding: 10px 0;\n  font-weight: 600;\n}\n.hm-root .hm-panel .hm-q-origins .hm-q-model td {\n  font-weight: 400;\n  color: var(--hm-soft);\n}\n.hm-root .hm-panel .hm-q-origins .hm-q-model td:first-child {\n  padding-left: 18px;\n}\n.hm-root .hm-panel .hm-q-source {\n  display: block;\n  min-height: 44px;\n  width: 100%;\n  padding: 0;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-lead-content small:not(:first-child) would reorder it against .hm-lead-gain > strong (equal specificity, shared property) */\n.hm-root .hm-q-source > small {\n  display: block;\n  font-weight: 400;\n  color: var(--hm-soft);\n}\n.hm-root .hm-q-skeleton {\n  flex-direction: column;\n  align-items: stretch;\n}\n.hm-root .hm-skeleton-card.hm-q-skeleton .hm-sk {\n  flex: none;\n}\n/* Six tabs: between phone and wide panels their names leave no room for the pictograms. */\n@container hm (min-width: 901px) and (max-width: 1100px) {\n  .hm-root .hm-tabs button {\n    padding-inline: 8px;\n  }\n}\n@container hm (min-width: 641px) and (max-width: 1100px) {\n  .hm-root .hm-tabs button .hm-icon {\n    display: none;\n  }\n}\n@container hm (max-width: 640px) {\n  .hm-root .hm-q-estimates {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n  .hm-root .hm-q-window-head > :last-child {\n    margin-left: 0;\n    flex-basis: 100%;\n  }\n  .hm-root .hm-q-summary,\n  .hm-root .hm-q-detail {\n    padding-inline: 10px;\n  }\n  .hm-root .hm-panel .hm-q-origins .hm-q-model {\n    width: auto;\n    margin-left: 14px;\n  }\n  .hm-root .hm-panel .hm-q-origins .hm-q-model td:first-child {\n    padding-left: 0;\n  }\n}\n/* Context: causes of a conversation's start size. */\n.hm-root .hm-ctx h3 {\n  margin: 20px 0 8px;\n  font-size: 16px;\n}\n.hm-root .hm-ctx h4 {\n  margin: 12px 0 4px;\n  font-size: 14px;\n}\n.hm-root .hm-ctx summary {\n  min-height: 44px;\n  padding: 10px 0;\n  font-weight: 600;\n}\n.hm-root .hm-ctx-change {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n}\n.hm-root .hm-ctx-rise {\n  color: var(--hm-red);\n  font-weight: 600;\n}\n.hm-root .hm-ctx-causes {\n  list-style: none;\n  margin: 8px 0;\n  padding: 0;\n}\n.hm-root .hm-ctx-causes li {\n  display: grid;\n  grid-template-columns: minmax(0, 2fr) minmax(0, 2fr) 76px 64px minmax(0, 2.4fr);\n  align-items: center;\n  gap: 4px 12px;\n  min-height: 44px;\n  border-bottom: 1px solid var(--hm-line);\n  font-variant-numeric: tabular-nums;\n}\n.hm-root .hm-ctx-name {\n  overflow-wrap: anywhere;\n  font-weight: 600;\n}\n.hm-root .hm-ctx-bar .hm-meter {\n  height: 10px;\n  margin: 0;\n}\n.hm-root .hm-ctx-causes strong,\n.hm-root .hm-ctx-share {\n  text-align: right;\n  white-space: nowrap;\n}\n.hm-root .hm-ctx-share {\n  color: var(--hm-soft);\n}\n.hm-root .hm-ctx-actions {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  gap: 6px;\n}\n.hm-root .hm-ctx-action {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 44px;\n  padding: 6px 12px;\n  border: 1px solid var(--hm-line);\n  border-radius: 6px;\n  background: var(--hm-card);\n  white-space: nowrap;\n}\n.hm-root .hm-ctx-action.copied {\n  color: var(--hm-green);\n  border-color: var(--hm-green);\n}\n.hm-root .hm-ctx-causes .hm-ctx-total {\n  font-weight: 600;\n  border-bottom: 0;\n}\n@container hm (max-width: 900px) {\n  .hm-root .hm-ctx-causes li {\n    grid-template-columns: minmax(0, 1fr) auto 64px;\n    padding: 8px 0;\n  }\n  .hm-root .hm-ctx-name {\n    grid-column: 1;\n  }\n  .hm-root .hm-ctx-causes strong {\n    grid-column: 2;\n    grid-row: 1;\n  }\n  .hm-root .hm-ctx-share {\n    grid-column: 3;\n    grid-row: 1;\n  }\n  .hm-root .hm-ctx-bar {\n    grid-column: 1 / -1;\n    grid-row: 2;\n  }\n  .hm-root .hm-ctx-actions {\n    grid-column: 1 / -1;\n    justify-content: flex-start;\n  }\n  .hm-root .hm-ctx-bar:empty,\n  .hm-root .hm-ctx-actions:empty {\n    display: none;\n  }\n  .hm-root .hm-ctx .hm-table .hm-card-id {\n    height: 44px;\n  }\n  .hm-root .hm-ctx-change {\n    min-height: 44px;\n  }\n}\n\n/* biome-ignore lint/style/noDescendingSpecificity: moving above .hm-lead-actions > button:hover would reorder it against .hm-dialog select (equal specificity, shared property) */\n.hm-root .hm-task-filters button {\n  min-height: 32px;\n  cursor: pointer;\n}\n";
  document.head.appendChild(style);
  ctx.onDispose(()=>style.remove());
  ctx.registerMany([{id:'page',area:ROUTES_AREA,title:'Usage',data:{path:'/usage'},render:()=>h(Page)}, {id:'nav',area:SIDEBAR_NAV_AREA,order:41,data:{codicon:'credit-card',label:'Usage',path:'/usage'}}]);
  const query = new URLSearchParams(location.search);
  if (query.has('usage')) {
    query.delete('usage');
    history.replaceState(history.state, '', location.pathname + (query.size ? '?' + query : '') + location.hash);
    setTimeout(() => host.navigate('/usage'), 0);
  }
}};
