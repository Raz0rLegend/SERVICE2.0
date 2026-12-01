/* SERVICE 2.0 — règles vérifiées côté appli : le « petit saut » (finir à 21h passées puis reprendre à l'aube le
   lendemain) est interdit dans les échanges, dès l'envoi de la demande. Module chargé après app.js. */
'use strict';
(() => {
  const send0 = ACTIONS.rqsend;
  ACTIONS.rqsend = function (el) {
    const type = $('#rqType') && $('#rqType').value, w = $('#rqWith') && $('#rqWith').value, date = $('#rqDate') && $('#rqDate').value;
    if (type === 'ECH' && w && date && ui.me) {
      const why = E.swapSaut(state, ui.me, w, date);
      if (why) return toast(`Échange impossible : ${why}`);
    }
    return send0.call(this, el);
  };
})();
