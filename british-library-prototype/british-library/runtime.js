/* Minimal runtime for the exported British Library prototype pages.
   Each page supplies window.__render(S, reg) (compiled from its template),
   a Component class extending DCLogic, and default props. */
(function () {
  var handlers = [];
  function reg(fn) { handlers.push(fn); return handlers.length - 1; }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    this.state = Object.assign({}, this.state, next);
    schedule();
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };
  window.DCLogic = DCLogic;

  var comp, root, pending = false;
  function schedule() { if (!pending) { pending = true; Promise.resolve().then(render); } }

  function render() {
    pending = false;
    handlers = [];
    var html = window.__render(comp.renderVals() || {}, reg);
    var next = document.createElement('div');
    next.id = 'app';
    next.innerHTML = html;
    window.morphdom(root, next, {
      onBeforeElUpdated: function (from, to) {
        // keep what the person is typing; the state already holds it
        if (from === document.activeElement && (from.tagName === 'INPUT' || from.tagName === 'TEXTAREA') && from.value === to.getAttribute('value')) {
          return true;
        }
        return true;
      }
    });
    // React-style value on <select> and <input>
    root.querySelectorAll('select[value]').forEach(function (el) { el.value = el.getAttribute('value'); });
    root.querySelectorAll('input[value]').forEach(function (el) { if (el.value !== el.getAttribute('value')) el.value = el.getAttribute('value'); });
  }

  function find(e, type) {
    var el = e.target;
    while (el && el !== root.parentNode) {
      if (el.getAttribute && el.hasAttribute('data-on-' + type)) return el;
      el = el.parentNode;
    }
    return null;
  }
  function fire(type, e, el) {
    var fn = handlers[+el.getAttribute('data-on-' + type)];
    if (typeof fn === 'function') fn(e);
  }
  function bind(domType, type) {
    document.addEventListener(domType, function (e) {
      var el = find(e, type);
      if (el) fire(type, e, el);
    }, domType === 'focusin' || domType === 'focusout');
  }

  window.__boot = function (Component, props) {
    root = document.getElementById('app');
    comp = new Component(props || {});
    comp.props = props || {};
    comp.state = comp.state || {};
    bind('click', 'click');
    bind('input', 'change');
    bind('change', 'change');
    bind('submit', 'submit');
    bind('focusin', 'focus');
    bind('focusout', 'blur');
    document.addEventListener('mouseover', function (e) {
      var el = find(e, 'mouseenter');
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) fire('mouseenter', e, el);
    });
    document.addEventListener('mouseout', function (e) {
      var el = find(e, 'mouseleave');
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) fire('mouseleave', e, el);
    });
    render();
    if (comp.componentDidMount) comp.componentDidMount();
    window.addEventListener('pagehide', function () { if (comp.componentWillUnmount) comp.componentWillUnmount(); });
  };
})();
