/* SK KeyCode — Public Institute & Frontend Routing Configuration (No Secrets) */
(function (global) {
  'use strict';

  var INSTITUTE_CONFIG = {
    name: 'SK Classes',
    type: 'Education',
    founderName: 'Sahil Ibrahim Khan',
    designation: 'Professor',
    ceoName: 'Sahil Khan',
    tagline: 'Key of Success',
    address: 'Patel Mohalla, Near Jama Masjid, Panvel, Navi Mumbai, 410206, India',
    phone: '+91 98202 14679',
    mobile: '9820214679',
    email: 'skclassess1@gmail.com',
  };

  function getApiBase() {
    if (typeof global.__SK_API_BASE__ === 'string') {
      return global.__SK_API_BASE__.replace(/\/+$/, '');
    }
    var meta = document.querySelector('meta[name="sk-api-base"]');
    if (meta && meta.content) {
      return meta.content.trim().replace(/\/+$/, '');
    }
    return '';
  }

  function apiUrl(path) {
    var clean = path.charAt(0) === '/' ? path : '/' + path;
    return getApiBase() + clean;
  }

  function getWhatsAppEnquiryUrl(customMessage) {
    var defaultText =
      'Hello Prof. Sahil Khan (SK Classes), I want to know more about courses and upcoming batch admission at KeyCode.';
    return 'https://wa.me/91' + INSTITUTE_CONFIG.mobile + '?text=' + encodeURIComponent(customMessage || defaultText);
  }

  global.SKConfig = {
    INSTITUTE_CONFIG: INSTITUTE_CONFIG,
    getApiBase: getApiBase,
    apiUrl: apiUrl,
    getWhatsAppEnquiryUrl: getWhatsAppEnquiryUrl,
  };
})(window);
