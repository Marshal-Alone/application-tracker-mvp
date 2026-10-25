(() => {
  if (window.__appTrackerContentLoaded) return;
  window.__appTrackerContentLoaded = true;

  function firstText(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el?.textContent?.replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
    return '';
  }

  function cleanLinkedInUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const viewMatch = parsed.pathname.match(/\/jobs\/view\/(\d+)/);
      if (viewMatch) return `https://www.linkedin.com/jobs/view/${viewMatch[1]}/`;
      const currentJobId = parsed.searchParams.get('currentJobId');
      if (currentJobId && /^\d+$/.test(currentJobId)) {
        return `https://www.linkedin.com/jobs/view/${currentJobId}/`;
      }
    } catch {
      // Keep original URL if parsing fails
    }
    return rawUrl;
  }

  function extractLinkedIn() {
    const role = firstText([
      'a[href*="/jobs/view/"]',
      '.job-details-jobs-unified-top-card__job-title h1',
      '.jobs-unified-top-card__job-title h1',
      '.top-card-layout__title',
      'h1',
    ]);

    let company = firstText([
      'p > a[href*="/company/"]',
      '.job-details-jobs-unified-top-card__company-name a',
      '.jobs-unified-top-card__company-name a',
      '.topcard__org-name-link',
    ]);
    if (!company) {
      const logo = document.querySelector('img[alt^="Company logo for" i]');
      if (logo?.alt) {
        company = logo.alt.replace(/^Company logo for\s+/i, '').trim();
      }
    }

    const location = firstText([
      '.job-details-jobs-unified-top-card__bullet',
      '.jobs-unified-top-card__bullet',
      '.topcard__flavor--bullet',
    ]);

    return { company, role, location, url: cleanLinkedInUrl(window.location.href) };
  }

  function extractInternshala() {
    return {
      company: firstText(['.heading_4_5 a', '.company_name', '.company-name']),
      role: firstText(['.heading_4_5.profile', '.profile', 'h1']),
      location: firstText(['#location_names a', '.location_names a']),
    };
  }

  function extractNaukri() {
    return {
      company: firstText(['.styles_jd-header-comp-name__MvqAI a', '.jd-header-comp-name a', '.comp-name']),
      role: firstText(['h1.styles_jd-header-title__rZwM1', '.jd-header-title', 'h1']),
      location: firstText(['.styles_jhc__loc___Du2H', '.location a', '.locWdth']),
    };
  }

  function extractIndeed() {
    const role = firstText([
      'h2[data-testid="jobsearch-JobInfoHeader-title"]',
      'h1.jobsearch-JobInfoHeader-title',
      'h1',
    ]).replace(/\s*-\s*job post\s*$/i, '');

    const company = firstText([
      '[data-testid="inlineHeader-companyName"] a',
      '[data-testid="inlineHeader-companyName"]',
      '[data-company-name="true"]',
    ]).replace(/\s+\d(?:\.\d)?\s*★?$/, '');

    const location = firstText([
      '[data-testid="inlineHeader-companyLocation"]',
      '[data-testid="job-location"]',
    ]);

    return { company, role, location };
  }

  function extractJobDetails() {
    const url = window.location.href;
    let data = { company: '', role: '', location: '' };

    if (url.includes('linkedin.com/jobs')) data = extractLinkedIn();
    else if (url.includes('internshala.com')) data = extractInternshala();
    else if (url.includes('naukri.com')) data = extractNaukri();
    else if (url.includes('indeed.com')) data = extractIndeed();
    else {
      data.role = firstText(['h1']);
      data.company = document.title.split(/[-|]/)[1]?.trim() || '';
    }

    return {
      company: data.company || '',
      role: data.role || '',
      location: data.location || '',
      appliedDate: new Date().toISOString().split('T')[0],
      status: 'Applied',
      notes: data.url || url,
    };
  }

  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.action === 'extractJob') {
      sendResponse({ job: extractJobDetails() });
    }
    return false;
  });
})();
