(() => {
    function scrape() {
        const job = findJobFromJsonLd()
        
        if (job !== null && job.description != null) {
            const sections = parseJobDescription(job.description);
            console.log(sections);
            return sections;
        }

        return null;
    }

    /*
        Notes:
        - JSON-LD stands for JSON for Linked Data, representing blocks of data so search engines
          can read details such as job title, descriptions, etc. without having to guess
    */
    function findJobFromJsonLd() {
        // Find every JSON-LD block on the page
        for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
            const data = parseJson(script.textContent);
            const job = findJob(data);
            if (job !== null) {
                return job;
            }
        }
        return null
    }

    // Attempt to parse the 
    function parseJson(textContent) {
        try {
            return JSON.parse(textContent);
        } catch {
            return null;
        }
    }

    /*
        - JSON-LD can be one of the following:
            - An object representing a single entity
            - An array of objects representing multiple entities
            - Wrapped in { "@graph": [...] }
    */
    function findJob(node) {
        if (!node || typeof node !== 'object') {
            return null;
        }

        if (Array.isArray(node)) {
            for (const n of node) {
                const job = findJob(n);
                if (job !== null) {
                    return job;
                }
            }
        } else if (isJobPosting(node)) {
            return node;
        } else if (node['@graph'] !== null) {
            const job = findJob(node['@graph']);
            if (job !== null) {
                return job;
            }
        }

        return null;
    }

    function isJobPosting(node) {
        const type = node['@type'];
        return type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'));
    }

    function parseJobDescription(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        let current = { 
            heading: null,
            kind: "other", 
            paragraphs: [],
            bullets: []
        };
        const sections = [];

        for (const el of doc.body.children) {
            const text = cleanText(el.textContent);
            // Catch any text with length = 0, null or undefined
            if (!text) {
                continue;
            }

            if (/^H[1-6]$/.test(el.tagName)) {
                current = {
                    heading : text,
                    kind: classify(text),
                    paragraphs: [],
                    bullets: []
                }
                sections.push(current);
            } else if (el.tagName === "UL" || el.tagName === "OL") {
                for (const li of el.querySelectorAll(':scope > li')) {
                    const textL = cleanText(li.textContent);
                    if (textL) {
                        current.bullets.push(textL);
                    }
                }
            } else {
                current.paragraphs.push(text);
            }
        }

        return sections;
    }

    function classify(heading) {
        const h = heading.toLowerCase();
        if (/nice to have|bonus|preferred|plus/.test(h)) return 'preferred';
        if (/need|require|qualif|must|you have|looking for|skills/.test(h)) return 'required';
        if (/you'll do|you will do|responsib|day.to.day/.test(h)) return 'responsibilities';
        if (/about the (role|team|position)/.test(h)) return 'role';
        if (/about/.test(h)) return 'company';
        
        return "other";
    } 

    function cleanText(text) {
        return text.replace(/[\u2018\u2019]/g, "'") // single-curly quotes ‘’
            .replace(/[\u201C\u201D]/g, '"') // double-curly quotes “”
            .replace(/\s+/g, ' ') // any run of whitespace becomes one
            .trim()
            .toLowerCase();
    }

    return scrape();
})();