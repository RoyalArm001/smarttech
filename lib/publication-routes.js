'use strict';

const fs = require('node:fs');
const path = require('node:path');
const seo = require('./seo-config');
const ssrRenderer = require('./ssr-renderer');
const articles = require('./seo-articles');
const landings = require('./seo-landings');

module.exports = function registerPublicationRoutes(app) {
  const routes = ['/blog', ...articles.articles.map(article => '/blog/' + article.slug), ...landings.landingPages.map(landing => '/' + landing.slug)];
  app.get(routes, (request, response) => {
    const language = ['en', 'ru'].includes(request.query.lang) ? request.query.lang : 'hy';
    try {
      const ssrHtml = ssrRenderer.renderPageHtml(request.originalUrl, { lang: language });
      if (ssrHtml) {
        return response
          .type('html')
          .set('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate')
          .send(ssrHtml);
      }
    } catch (error) {
      console.warn('Publication SSR fallback:', error && error.message ? error.message : error);
    }

    const article = articles.getArticleBySlug(request.path.slice('/blog/'.length), language);
    const landing = landings.getLandingBySlug(request.path.slice(1), language);
    let meta;
    let template;
    if (article) {
      template = 'article';
      meta = articles.buildArticleRouteSeo(article);
    } else if (landing) {
      template = 'landing';
      meta = landings.buildLandingRouteSeo(landing);
    } else {
      template = 'blog';
      meta = seo.getRouteSeo('blog', language);
    }
    const html = fs.readFileSync(path.resolve(__dirname, 'page-templates', template + '.html'), 'utf8');
    response.type('html').set('Cache-Control', 'no-store').send(seo.applySeo(html, meta, language));
  });
};
