const scrapeButton = document.querySelector('.scrapebutton');
const output = document.querySelector('#output');

scrapeButton.addEventListener('click', async () => {
    console.log("Scrape button clicked\n");
    try {
        const [ tab ] = await chrome.tabs.query({
            active: true,
            currentWindow: true
        });
        const [{ result }] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['scrape.js']
        });

        if (!result) {
            console.log("No result was found");
        } else {
            console.log("Found result, check the scrape.js console log");
            render(result);
        }
    } catch (err) {
        console.log("Error scraping: %s", err.message);
    }
});

function render(result) {
    output.replaceChildren();   // clear old content
    for (const section of result) {
        const div = el('div');
        div.className = 'section';
        div.append(el('div', section.kind), el('h3', section.heading ?? '(intro)'));
        div.firstChild.className = 'kind';

        for (const p of section.paragraphs) div.append(el('p', p));

        if (section.bullets.length) {
            const ul = el('ul');
            for (const b of section.bullets) ul.append(el('li', b));
            div.append(ul);
        }
        output.append(div);
    }
}

function el(tag, text) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
}