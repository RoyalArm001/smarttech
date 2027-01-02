(function (site) {
  site.sections.contact = function contact() {
    var e = site.utils.escapeHtml;
    var contacts = site.content.contacts || {};
    var labels = site.i18n.get("contact.labels", {}) || {};
    var map = contacts.map || { lat: 40.1763311, lng: 44.5111915 };
    var mapUrl = "https://maps.google.com/?ll=" + map.lat + "," + map.lng;
    var phoneLabels = [labels.office, labels.powder, labels.store, labels.main];
    var emails = contacts.emails && contacts.emails.length ? contacts.emails : (contacts.email ? [contacts.email] : []);

    var phoneLinks = (contacts.phones || []).map(function (phone, index) {
      return '' +
        '<a class="contact-line" href="' + e(site.utils.telHref(phone.number)) + '">' +
          '<span>' + e(site.i18n.language === "hy" ? phone.label || phoneLabels[index] || "" : phoneLabels[index] || phone.label || "") + '</span>' +
          '<strong>' + e(site.utils.phoneDisplay(phone.number)) + '</strong>' +
        '</a>';
    }).join("");

    var socialLinks = (contacts.socials || []).map(function (social) {
      return '<a href="' + e(social.href) + '" target="_blank" rel="noreferrer">' + e(social.label) + '</a>';
    }).join("");

    var emailLinks = emails.map(function (email, index) {
      var title = index === 0 ? "Email" : "Email " + (index + 1);
      return '' +
        '<a class="contact-line" href="mailto:' + e(email) + '">' +
          '<span>' + e(title) + '</span><strong>' + e(email) + '</strong>' +
        '</a>';
    }).join("");

    return '' +
      site.sections.pageHero({
        eyebrow: site.i18n.get("contact.eyebrow"),
        eyebrowKey: "contact.eyebrow",
        title: site.i18n.get("contact.title"),
        titleKey: "contact.title",
        text: site.i18n.get("contact.text"),
        textKey: "contact.text",
        image: "/img/cctv/monitoring-room.jpg",
        tone: "contact"
      }) +
      '<section id="contact" class="section contact-section">' +
        '<div class="container contact-grid">' +
          '<div class="contact-copy reveal">' +
            '<div class="contact-lines">' +
              phoneLinks +
              emailLinks +
              '<a class="contact-line" href="' + e(mapUrl) + '" target="_blank" rel="noreferrer">' +
                '<span>' + e(labels.address) + '</span><strong>' + e(site.i18n.language === "hy" ? contacts.addressHy : contacts.address) + '</strong>' +
              '</a>' +
            '</div>' +
            '<div class="social-row">' + socialLinks + '</div>' +
          '</div>' +
          '<form class="contact-form reveal" id="contact-form" action="#" method="post" novalidate>' +
            '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" hidden>' +
            '<label>' + e(labels.name) + '<input name="name" autocomplete="name" minlength="2" maxlength="120" required></label>' +
            '<label>' + e(labels.phone) + '<input name="phone" type="tel" autocomplete="tel" maxlength="40" required></label>' +
            '<label>Email<input name="email" type="email" autocomplete="email" maxlength="254"></label>' +
            '<label>' + e(labels.message) + '<textarea name="message" rows="5" minlength="10" maxlength="4000" required></textarea></label>' +
            '<button class="button button-primary" type="submit">' + e(labels.send) + '</button>' +
            '<p class="form-status" id="form-status" aria-live="polite"></p>' +
          '</form>' +
        '</div>' +
      '</section>';
  };
})(window.SmartTech);
