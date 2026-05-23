// Define elements
const sidebar = document.getElementById('sidebar');
const showSidebarButton = document.getElementById('showSidebarButton');
const mainContent = document.getElementById('mainContent');
const menuSearchInput = document.getElementById('menuSearchInput')
const historyList = document.getElementById('history');
const fromToInputs = document.getElementById('fromToInputs');
const onInput = document.getElementById('onInput');
const fromDate = document.getElementById('fromDate');
const toDate = document.getElementById('toDate');
const onDate = document.getElementById('onDate');
const searchInput = document.getElementById('searchInput')
const resultContent = document.getElementById('resultContent');

// Utility functions to handle structured localStorage
function getStoredData(namespace, placeholder={}) {
    const data = localStorage.getItem(namespace);
    return data ? JSON.parse(data) : placeholder;
}

function saveStoredData(namespace, data) {
    localStorage.setItem(namespace, JSON.stringify(data));
}

function addContentToStorage(namespace, uuid, content) {
    const storedData = getStoredData(namespace);
    if (content !== undefined) {
        storedData[uuid] = content;
    } else {
        storedData.push(uuid);
    }
    saveStoredData(namespace, storedData);
}

function removeContentFromStorage(namespace, uuid) {
    const storedData = getStoredData(namespace);
    if (storedData[uuid]) {
        delete storedData[uuid];
        saveStoredData(namespace, storedData);
    }
}

function isContentStored(namespace, uuid) {
    const storedData = getStoredData(namespace);
    return storedData.hasOwnProperty(uuid);
}

// Initialize search history from localStorage
const defaultSettings = {
    searchIn: ['title', 'main_text'],
    sortBy: 'published_at',
    numResults: 20,
    numSimilar: 10
};
let searchResults = getStoredData('searchResults');
let searchHistory = getStoredData('searchHistory', []);
let currentSettings = getStoredData('searchSettings', defaultSettings);

// On page load, restore search history UI
window.onload = () => {
    searchHistory.forEach(id => {
        if (searchResults[id]) {
            addSearchToHistory(id, searchResults[id].displayName);
        }
    });
};

// Toggle Sidebar
function toggleSidebar() {
    if (sidebar.classList.contains('hide')) {
        // Show sidebar with smooth transition
        sidebar.classList.remove('hide'); // Start expanding the sidebar
        mainContent.classList.remove('shifted'); // Shift main content back to the right
        showSidebarButton.classList.add('hidden');

    } else {
        // Hide sidebar with smooth transition
        sidebar.classList.add('hide'); // Start hiding the sidebar
        mainContent.classList.add('shifted'); // Shift main content left to cover sidebar

        // Delay showing the show button until the sidebar has fully hidden
        setTimeout(() => {
            showSidebarButton.classList.remove('hidden'); // Show show button
        }, 300); // Delay matches transition duration
    }
}

// Filter menu items in the sidebar
function filterMenu() {
    const input = menuSearchInput.value.toLowerCase();
    const menuItems = historyList.querySelectorAll('li');
    menuItems.forEach(item => {
        if (item.textContent.toLowerCase().includes(input)) {
            item.style.display = '';
        } else {
            item.style.display = 'none';
        }
    });
}

// Open history options (rename, archive, delete)
function openHistoryOptions(id, event) {
    event.stopPropagation(); // Prevent the click event from triggering the closeMenu function immediately

    // Check if a menu already exists and remove it
    const existingMenu = document.querySelector('.history-options-menu');
    if (existingMenu) {
        document.body.removeChild(existingMenu);
    }

    // Create a temporary menu element
    const menu = document.createElement('div');
    menu.className = 'history-options-menu';
    menu.style.position = 'absolute';
    menu.style.zIndex = 1000;

    // Add "Rename" option
    const renameOption = document.createElement('button');
    renameOption.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Rename';
    renameOption.onclick = () => {
        const newName = prompt('Enter new display name:', searchResults[id].displayName);
        if (newName && newName.trim() !== '') {
            searchResults[id].displayName = newName.trim();
            saveStoredData('searchResults', searchResults);
            updateHistoryUI(); // Refresh the UI to reflect changes
        }
        closeMenu();
    };
    menu.appendChild(renameOption);

    // Add "Archive" option
    const archiveOption = document.createElement('button');
    if (searchResults[id].starred) {
        archiveOption.innerHTML = '<i class="fa-solid fa-heart"></i> Reset';
        archiveOption.style.color = 'lightcoral';
    } else {
        archiveOption.innerHTML = '<i class="fa-solid fa-heart"></i> Archive';
    }
    archiveOption.onclick = () => {
        searchResults[id].starred = !searchResults[id].starred;
        saveStoredData('searchResults', searchResults);
        updateHistoryUI();
        closeMenu();
    };
    menu.appendChild(archiveOption);

    // Add "Delete" option
    const deleteOption = document.createElement('button');
    deleteOption.innerHTML = '<i class="fa-regular fa-trash-can"></i> Delete';
    deleteOption.style.color = 'darkred';
    deleteOption.onclick = () => {
        if (confirm('Are you sure you want to delete this record?')) {
            // Delete the specified search result and update history
            delete searchResults[id];
            searchHistory = searchHistory.filter(historyId => historyId !== id);
            saveStoredData('searchResults', searchResults);
            saveStoredData('searchHistory', searchHistory);
            updateHistoryUI(); // Refresh the UI to reflect changes

            // Collect all unique UUIDs from remaining search results
            const remainingUuids = new Set();
            for (const searchId in searchResults) {
                if (searchResults.hasOwnProperty(searchId)) {
                    const dataEntries = searchResults[searchId].data.data;
                    dataEntries.forEach(entry => remainingUuids.add(entry.uuid));
                }
            }

            // Get current articleContentStore data
            const articleContentStore = getStoredData('articleContentStore');

            // Remove any UUIDs from articleContentStore that are not in remainingUuids
            for (const uuid in articleContentStore) {
                if (!remainingUuids.has(uuid)) {
                    delete articleContentStore[uuid];
                }
            }

            // Save the updated articleContentStore back to localStorage
            saveStoredData('articleContentStore', articleContentStore);

            // Optional: Notify the user about the cleanup
            console.log('Unused article content removed from storage');
        }
        closeMenu();
    };
    menu.appendChild(deleteOption);

    // Append and position the menu
    document.body.appendChild(menu);
    menu.style.top = `${event.clientY}px`;
    menu.style.left = `${event.clientX}px`;

    // Close the menu when clicking outside
    const closeMenu = (e) => {
        if (!e || !menu.contains(e.target)) {
            if (menu.parentNode) {
                document.body.removeChild(menu);
            }
            document.removeEventListener('click', closeMenu);
        }
    };

    // Delay adding the event listener to avoid immediate removal
    setTimeout(() => document.addEventListener('click', closeMenu), 0);
}

// Update history UI to refresh after rename, archive, or delete
function updateHistoryUI() {
    // Read the updated data from local storage
    searchResults = JSON.parse(localStorage.getItem('searchResults')) || {};
    searchHistory = JSON.parse(localStorage.getItem('searchHistory')) || [];

    historyList.innerHTML = ''; // Clear current list

    // Re-populate the history UI with updated data
    searchHistory.forEach(id => {
        if (searchResults[id]) {
            addSearchToHistory(id, searchResults[id].displayName);
        }
    });
}

// Store API keys and CORS proxy
const apiKeys = {
    thenewsapi: "NEWS_API_KEY",
    gemini: "GEMINI_API_KEY",
};
const proxyUrls = [
    'https://proxy.cors.sh/'
];
const baseMessage = 'Extract the main bullet points summarizing the key facts and events from the following news report. Present the information in concise bullet points that capture the most important details and relevant highlights.';

// Option dropdowns
const activeMenus = {};

function toggleDropdown(id) {
    const dropdown = document.getElementById(id);
    if (dropdown) {
        if (activeMenus[id]) {
            dropdown.style.display = 'none';
            activeMenus[id] = false;
        } else {
            closeAllDropdowns();
            dropdown.style.display = 'block';
            activeMenus[id] = true;
        }
    }
}

// Close all dropdowns
function closeAllDropdowns() {
    Object.keys(activeMenus).forEach(id => {
        const menu = document.getElementById(id);
        if (menu) menu.style.display = 'none';
        activeMenus[id] = false;
    });
}

// Close dropdown when clicking outside
document.addEventListener('click', function (event) {
    const isClickInsideDropdown = Object.keys(activeMenus).some(id => {
        const dropdown = document.getElementById(id);
        return dropdown && dropdown.contains(event.target);
    });

    const isClickOnToggleButton = Array.from(document.querySelectorAll('.option')).some(button => {
        return button.contains(event.target);
    });

    if (!isClickInsideDropdown && !isClickOnToggleButton) {
        closeAllDropdowns();
    }
});

document.querySelectorAll('.clear-button').forEach(button => {
    button.addEventListener('click', () => {
        const dropdown = button.closest('.dropdown');
        if (dropdown.id === 'timeDropdown') {
            // Clear all date inputs and reset radio buttons within the time dropdown
            const inputs = dropdown.querySelectorAll('input[type="date"]');
            inputs.forEach(input => {
                input.value = '';
                input.disabled = true; // Disable the inputs after clearing
            });

            const radioButtons = dropdown.querySelectorAll('input[name="timeMode"]');
            radioButtons.forEach(radio => radio.checked = false);

            // Hide input groups
            const fromToInputs = dropdown.querySelector('#fromToInputs');
            const onInput = dropdown.querySelector('#onInput');
            if (fromToInputs) fromToInputs.style.display = 'none';
            if (onInput) onInput.style.display = 'none';
        } else {
            // Clear all checkbox and text inputs in the dropdown
            const inputs = dropdown.querySelectorAll('input[type="checkbox"], input[type="text"]');
            inputs.forEach(input => input.checked = false || (input.value = ''));
        }
    });
});

function toggleTimeInputs(mode) {

    if (mode === 'fromTo') {
        fromToInputs.style.display = 'block';
        onInput.style.display = 'none';
        fromDate.disabled = false;
        toDate.disabled = false;
        onDate.disabled = true;
        onDate.value = ''; // Clear the "On" input when switching to "From-To" mode
    } else if (mode === 'on') {
        fromToInputs.style.display = 'none';
        onInput.style.display = 'block';
        fromDate.disabled = true;
        toDate.disabled = true;
        onDate.disabled = false;
        fromDate.value = ''; // Clear the "From" input when switching to "On" mode
        toDate.value = '';   // Clear the "To" input when switching to "On" mode
    }
}

function filterList(inputId, containerId) {
    const input = document.getElementById(inputId);
    input.addEventListener('input', () => {
        const filter = input.value.toLowerCase();
        const container = document.getElementById(containerId);
        const items = container.querySelectorAll('label');
        
        items.forEach(item => {
            const label = item.textContent.toLowerCase();
            if (label.includes(filter)) {
                item.parentElement.style.display = ''; // Ensure any custom display properties remain
            } else {
                item.parentElement.style.display = 'none';
            }
        });
    });
}

filterList('searchCountry', 'localeDropdown');
filterList('searchLanguage', 'languageDropdown');

function openAdvancedSearch() {
    // Create an overlay to disable interactions with the base page
    let overlay = document.createElement('div');
    overlay.id = 'overlay';
    document.body.appendChild(overlay);

    // Create a container for the popup
    let container = document.createElement('div');
    container.classList.add('popupContainer')

    // Add form elements, using the existing <h3> as the draggable header
    container.innerHTML = `
        <h3 id="dragHeader">Advanced Search</h3>
        <p>Contain all of the following keywords:</p>
        <input type="text" id="andKeywords"><br>
        <p>Contain any of the following keywords:</p>
        <input type="text" id="orKeywords"><br>
        <p>Not contain any of the following keywords:</p>
        <input type="text" id="notKeywords"><br>
        <p><i class="fa-solid fa-circle-exclamation"></i> Separate keywords by spaces. Wrap phrases in "".</p><br>
        <div class="popup-button-container">
            <button id="applyBtn">Apply</button>
            <button id="cancelBtn">Cancel</button>
        </div>
    `;

    document.body.appendChild(container);

    // Make the container draggable by the <h3> header
    dragElement(container, document.querySelector('.popupContainer h3'));

    // Add event listeners
    document.getElementById('applyBtn').addEventListener('click', () => {
        let andInput = document.getElementById('andKeywords').value.trim();
        let orInput = document.getElementById('orKeywords').value.trim();
        let notInput = document.getElementById('notKeywords').value.trim();

        let andKeywords = parseKeywords(andInput);
        let orKeywords = parseKeywords(orInput);
        let notKeywords = parseKeywords(notInput);

        let searchString = '';
        if (andKeywords) {
            searchString += andKeywords.join(' + ');
        }
        if (orKeywords) {
            searchString += (andKeywords ? ' + ' : '') + `(${orKeywords.join(' | ')})`;
        }
        if (notKeywords) {
            searchString += (andKeywords || orKeywords ? ' ' : '') + notKeywords.map(kw => `-${kw}`).join(' ');
        }

        console.log('Search Input:', searchString);
        searchInput.value = searchString;

        // Close the popup and overlay
        document.body.removeChild(container);
        document.body.removeChild(overlay);
    });

    document.getElementById('cancelBtn').addEventListener('click', () => {
        document.body.removeChild(container);
        document.body.removeChild(overlay);
    });
}

function dragElement(element, header) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    header.onmousedown = function (e) {
        e.preventDefault();
        // Get the mouse cursor position at startup
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    };

    function elementDrag(e) {
        e.preventDefault();
        // Calculate the new cursor position
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        // Set the element's new position
        element.style.top = (element.offsetTop - pos2) + "px";
        element.style.left = (element.offsetLeft - pos1) + "px";
    }

    function closeDragElement() {
        // Stop moving when mouse button is released
        document.onmouseup = null;
        document.onmousemove = null;
    }
}

function parseKeywords(input) {
    if (!input) return [];
    let regex = /"([^"]+)"|(\S+)/g;
    let matches = [];
    let match;
    while ((match = regex.exec(input)) !== null) {
        if (match[1]) {
            matches.push(`"${match[1]}"`); // Keep the quotes around phrases
        } else {
            matches.push(match[2]);
        }
    }
    return matches;
}

// Perform search function
async function performSearch() {
    const searchValue = searchInput.value.trim();
    const searchButton = document.querySelector('.search-button');
    const searchIcon = searchButton.querySelector('i');

    if (!searchValue) return;

    // Add the glow class to the icon to indicate loading
    searchButton.disabled = true;
    searchIcon.classList.add('glow');

    // Collect selected categories
    const selectedCategories = Array.from(document.querySelectorAll('input[name="category"]:checked'))
        .map(input => input.value.toLowerCase())
        .join(',');

    // Collect time options
    const fromToMode = document.getElementById('fromToMode').checked;
    const onMode = document.getElementById('onMode').checked;

    // Collect selected locales
    const selectedLocales = Array.from(document.querySelectorAll('input[name="locale"]:checked'))
        .map(input => input.id)
        .join(',');

    // Collect selected languages (exclude any input with 'Lang' in its ID)
    const selectedLanguages = Array.from(document.querySelectorAll('input[name="language"]:checked'))
        .map(input => input.id.replace('Lang', ''))
        .join(',');

    // Construct the query parameters
    let apiUrl = `https://api.thenewsapi.com/v1/news/top?api_token=${apiKeys.thenewsapi}&search=${encodeURIComponent(searchValue)}`;
    if (
        currentSettings.searchIn.length > 0 &&
        JSON.stringify(currentSettings.searchIn) !== JSON.stringify(['title', 'main_text'])
    ) {
        apiUrl += `&search_fields=${currentSettings.searchIn.join(',')}`;
    }
    apiUrl += `&limit=${currentSettings.numResults}&sort=${currentSettings.sortBy}`

    if (selectedCategories) {
        apiUrl += `&categories=${selectedCategories}`;
    }
    if (fromToMode && fromDate && toDate) {
        apiUrl += `&published_after=${fromDate.value}&published_before=${toDate.value}`;
    } else if (onMode && onDate.value) {
        apiUrl += `&published_on=${onDate.value}`;
    }
    if (selectedLocales) {
        apiUrl += `&locale=${selectedLocales}`;
    }
    if (selectedLanguages) {
        apiUrl += `&language=${selectedLanguages}`;
    }

    try {
        const response = await fetch(apiUrl);
        const result = await response.json();

        // Generate a unique ID for this result
        const resultId = `search-${Date.now()}`;

        // Store result data
        searchResults[resultId] = {
            displayName: searchValue,
            data: result
        };
        searchHistory.push(resultId);

        // Save to localStorage
        saveStoredData('searchResults', searchResults);
        saveStoredData('searchHistory', searchHistory);

        // Add to search history UI
        addSearchToHistory(resultId, searchValue);

        // Display results
        displaySearchResults(result, resultId);

        // Clear search input after processing
        searchInput.value = '';
    } catch (error) {
        console.error('Error fetching news:', error);
        searchIcon.classList.add('error');
        setTimeout(() => {
            searchIcon.classList.remove('error'); // Remove the error state after a delay
        }, 3000);
    } finally {
        // Remove the glow class after fetching
        searchIcon.classList.remove('glow');
        searchButton.disabled = false;
    }
}

//Activate search when hit enter in the search bar
document.getElementById('searchInput').addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        performSearch();
    }
});

function addSearchToHistory(id, name) {
    const newItem = document.createElement('li');
    newItem.textContent = name;
    newItem.setAttribute('data-id', id);
    newItem.onclick = () => displaySearchResults(searchResults[id].data);
    
    // Check if the item is archived and apply color
    if (searchResults[id].starred) {
        newItem.style.color = 'lightcoral'; // Change color for archived items
    }

    // Add three-dot button for options (rename, archive, delete)
    const optionsButton = document.createElement('button');
    optionsButton.textContent = '⋮';
    optionsButton.onclick = (e) => {
        openHistoryOptions(id, e);
    };

    newItem.appendChild(optionsButton);
    
    // Insert new item at the top of the list
    historyList.insertBefore(newItem, historyList.firstChild);
}

// Display search results in a gallery
function displaySearchResults(result) {
    resultContent.innerHTML = ''; // Clear previous results

    const gallery = document.createElement('div');
    gallery.classList.add('news-gallery');

    result.data.forEach(article => {
        const articleContainer = document.createElement('div');
        articleContainer.classList.add('article-item');

        // Title
        const title = document.createElement('h2');
        title.textContent = article.title;
        articleContainer.appendChild(title);

        // Description
        const description = document.createElement('p');
        description.textContent = article.description;
        articleContainer.appendChild(description);

        // Container for source, time, and buttons
        const sourceTimeAndButtonsContainer = document.createElement('div');
        sourceTimeAndButtonsContainer.style.display = 'flex';
        sourceTimeAndButtonsContainer.style.alignItems = 'center';
        sourceTimeAndButtonsContainer.style.justifyContent = 'space-between';

        // Source and published date
        const sourceAndTime = document.createElement('span');
        const formattedDate = new Date(article.published_at).toISOString().slice(0, 16).replace('T', ' ');
        sourceAndTime.textContent = `${article.source} ${formattedDate}`;

        // Button container
        const buttonContainer = document.createElement('div');
        buttonContainer.classList.add('button-container');

        // Get content button
        const contentButton = document.createElement('button');
        const contentIcon = document.createElement('i');
        contentIcon.className = 'fa-solid fa-code'; // Use the FontAwesome icon
        contentButton.appendChild(contentIcon);
        contentButton.title = 'Get Full Content'; // Add a title for accessibility and clarity
        contentButton.dataset.url = article.url; // Store the URL for later use

        // Check if the content is already in localStorage under 'articleContentStore'
        if (isContentStored('articleContentStore', article.uuid)) {
            contentIcon.style.color = 'green'; // Change the icon color to green
            contentButton.onclick = () => toggleContentDisplay(articleContainer, contentButton, article.uuid);
        } else {
            contentButton.onclick = () => fetchAndDisplayContent(article.url, articleContainer, contentButton, article.uuid);
        }

        buttonContainer.appendChild(contentButton);

        // Visit source button
        const visitButton = document.createElement('button');
        visitButton.innerHTML = '<i class="fa-solid fa-link"></i>'; // Use the FontAwesome icon
        visitButton.title = 'Visit Source'; // Add a title for accessibility and clarity
        visitButton.onclick = () => window.open(article.url, '_blank');
        buttonContainer.appendChild(visitButton);

        // Bookmark button
        const bookmarkButton = document.createElement('button');
        bookmarkButton.innerHTML = '<i class="fa-solid fa-bookmark"></i>'; // Use the FontAwesome icon
        bookmarkButton.title = 'Bookmark'; // Add a title for accessibility
        bookmarkButton.style.color = isContentStored('bookmarks', article.uuid) ? 'yellow' : ''; // Set initial color based on bookmark status
        bookmarkButton.onclick = () => bookmarkArticle(article, bookmarkButton);
        buttonContainer.appendChild(bookmarkButton);

        // Find similar button
        const similarButton = document.createElement('button');
        similarButton.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i>'; // Use the FontAwesome icon
        similarButton.title = 'Find Similar'; // Add a title for accessibility
        similarButton.onclick = () => findSimilarArticles(article.uuid, article.title, similarButton);
        buttonContainer.appendChild(similarButton);

        // Append source and time and buttons to their container
        sourceTimeAndButtonsContainer.appendChild(sourceAndTime);
        sourceTimeAndButtonsContainer.appendChild(buttonContainer);

        // Append the combined container to the article container
        articleContainer.appendChild(sourceTimeAndButtonsContainer);
        gallery.appendChild(articleContainer);
    });

    resultContent.appendChild(gallery);
    resultContent.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Function to create and append a text area and buttons to the article container
function createAndAppendTextArea(content, articleContainer, contentButton, uuid) {
    const contentContainer = document.createElement('div');
    contentContainer.className = 'content-container'
    const textArea = document.createElement('textarea');
    textArea.value = content;
    textArea.className = 'styled-textarea'; // Apply the CSS class
    textArea.readOnly = true;
    textArea.setAttribute('data-uuid', uuid); // Add a data attribute for easy reference
    textArea.setAttribute('name', 'content');

    // Create a container for the buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'button-container';

    // Append the textarea and button container to the articleContainer
    contentContainer.appendChild(textArea);
    contentContainer.appendChild(buttonContainer);
    articleContainer.appendChild(contentContainer)

    // Itemize button
    const itemizeButton = document.createElement('button');
    itemizeButton.innerHTML = '<i class="fa-solid fa-list-ul"></i>';
    itemizeButton.title = 'Generate Bullet Points';

    // Check if the itemization already exists
    if (isContentStored('itemizedContentStore', uuid)) {
        const storedItemizedContent = getStoredData('itemizedContentStore')[uuid];
        resultBox = generateItemizedContainer(articleContainer, itemizeButton, uuid);
        resultBox.value = storedItemizedContent;
        const itemizeIcon = itemizeButton.querySelector('i');
        itemizeIcon.style.color = 'green'; // Change the button color to indicate existing itemization
        itemizeButton.onclick = () => toggleItemizedResult(articleContainer, uuid);
    } else {
        itemizeButton.onclick = async () => {
            await itemizeContent(articleContainer, itemizeButton, uuid)
        };
    }
    buttonContainer.appendChild(itemizeButton);

    // Copy button
    const copyButton = document.createElement('button');
    copyButton.innerHTML = '<i class="fa-solid fa-clone"></i>';
    copyButton.title = 'Copy to Clipboard';
    copyButton.onclick = () => {
        navigator.clipboard.writeText(textArea.value)
            .then(() => {
                // Change icon to a tick
                copyButton.innerHTML = '<i class="fa-solid fa-check"></i>';
                
                // Change back to original icon after 2 seconds
                setTimeout(() => {
                    copyButton.innerHTML = '<i class="fa-solid fa-clone"></i>';
                }, 1500);
            })
            .catch(err => console.error('Failed to copy content:', err));
    };
    buttonContainer.appendChild(copyButton);

    // Delete button
    const deleteButton = document.createElement('button');
    deleteButton.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
    deleteButton.style.color = 'red';
    deleteButton.title = 'Delete content';
    deleteButton.onclick = () => {
        removeContentFromStorage('articleContentStore', uuid);
        articleContainer.removeChild(contentContainer);

        // Revert the "Get Content" button to its initial state
        const icon = contentButton.querySelector('i');
        icon.style.color = ''; // Reset icon color
        contentButton.onclick = () => fetchAndDisplayContent(contentButton.dataset.url, articleContainer, contentButton, uuid);
    };
    buttonContainer.appendChild(deleteButton);
}

// Get content function
async function fetchAndDisplayContent(url, articleContainer, button, uuid) {
    const icon = button.querySelector('i');
    button.disabled = true;
    icon.classList.add('glow');

    let success = false;

    for (const proxyUrl of proxyUrls) {
        try {
            // Attempt to fetch the HTML content with the current proxy URL
            const response = await fetch(proxyUrl + encodeURI(url), {
                headers: {
                'x-cors-api-key': 'test_c173f47220b423e77c971674235e35492fb428ed5a8432240e7979f15ed9a967'
                }
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch with proxy: ${proxyUrl}`);
            }

            const htmlContent = await response.text();

            // Parse the HTML string into a document
            const parser = new DOMParser();
            const doc = parser.parseFromString(htmlContent, 'text/html');

            // Use Readability to parse the document
            const article = new Readability(doc).parse();

            if (article && article.textContent) {
                // Clean up the article text
                let cleanedText = article.textContent
                    .replace(/^\s+|\s+$/gm, '') // Remove leading/trailing white spaces and line breaks
                    .replace(/(\s*\n\s*){2,}/g, '\n'); // Replace consecutive line breaks with a single line break

                // Store the content in localStorage as a uuid-content pair under 'articleContentStore'
                addContentToStorage('articleContentStore', uuid, cleanedText);

                // Create and append the text area
                createAndAppendTextArea(cleanedText, articleContainer, button, uuid);

                // Update the button behavior after successful fetch
                icon.style.color = 'green'; // Change the icon color to green
                button.onclick = () => toggleContentDisplay(articleContainer, button, uuid);
                
                success = true;
                break; // Exit the loop as the fetch was successful
            } else {
                throw new Error('Article content could not be parsed');
            }
        } catch (error) {
            console.error(`Error with proxy ${proxyUrl}:`, error);
        }
    }

    if (!success) {
        // If none of the proxy URLs succeeded, display an error message
        const errorMsg = document.createElement('p');
        errorMsg.textContent = 'Cannot fetch the article';
        errorMsg.style.color = 'red'; // Set the text color to red
        articleContainer.appendChild(errorMsg);
        icon.classList.add('error');
        setTimeout(() => {
            icon.classList.remove('error'); // Remove the error state after a delay
        }, 3000);
    }

    // Remove the glow class after attempting fetch
    icon.classList.remove('glow');
    button.disabled = false;
}

// Function to toggle content display if already stored
function toggleContentDisplay(articleContainer, contentButton, uuid) {
    const contentContainer = articleContainer.querySelector('.content-container');
    if (contentContainer) {
        const textArea = contentContainer.querySelector(`textarea[data-uuid="${uuid}"]`);
        const buttonContainer = contentContainer.querySelector('.button-container');
        if (textArea && buttonContainer) {
            textArea.style.display = textArea.style.display === 'none' ? '' : 'none';
            buttonContainer.style.display = textArea.style.display;
        }
    } else {
        // Create the text area if it hasn't been created yet
        const storedContent = getStoredData('articleContentStore')[uuid];
        if (storedContent) {
            createAndAppendTextArea(storedContent, articleContainer, contentButton, uuid);
        }
    }
}

// Bookmark article function
function bookmarkArticle(article, button) {
    // Get bookmarks from local storage as an object
    const bookmarks = getStoredData('bookmarks');

    if (!isContentStored('bookmarks', article.uuid)) {
        // Add the article if it's not already bookmarked
        bookmarks[article.uuid] = article; // Store the whole article object
        button.style.color = 'yellow'; // Change the button color to yellow
    } else {
        // Remove the article if it's already bookmarked
        delete bookmarks[article.uuid];
        button.style.color = ''; // Change the button color back to default
    }

    // Update local storage
    saveStoredData('bookmarks', bookmarks);
}

// Find similar articles function
async function findSimilarArticles(uuid, title, button) {
    icon = button.querySelector('i')
    button.disabled = true;
    icon.classList.add('glow');
    let apiUrl = `https://api.thenewsapi.com/v1/news/similar/${uuid}?api_token=${apiKeys.thenewsapi}`;
    apiUrl += `&limit=${currentSettings.numSimilar}`

    try {
        const response = await fetch(apiUrl);
        const result = await response.json();

        // Generate new ID for similar articles
        const resultId = `similar-${Date.now()}`;
        searchResults[resultId] = {
            displayName: `Similar: ${title}`,
            data: result
        };
        searchHistory.push(resultId);

        // Add to search history UI
        addSearchToHistory(resultId, `Similar: ${title}`);

        // Display similar articles
        displaySearchResults(result, resultId);
    } catch (error) {
        console.error('Error fetching similar articles:', error);
        icon.classList.add('error');
        setTimeout(() => {
            icon.classList.remove('error'); // Remove the error state after a delay
        }, 3000);
    } finally {
        // Remove the glow class after fetching
        icon.classList.remove('glow');
        button.disabled = false;
    }
}

// Function to call GPT API and itemize content
async function itemizeContent(articleContainer, button, uuid) {
    const apiKey = apiKeys.gemini
    const title = articleContainer.querySelector('h2');
    const textArea = articleContainer.querySelector(`textarea[data-uuid="${uuid}"]`);
    const icon = button.querySelector('i');
    button.disabled = true;
    icon.classList.add('glow');

    try {
        // Create a new text area to display the result
        let resultBox = articleContainer.querySelector(`textarea[data-uuid-result="${uuid}"]`);
        if (!resultBox) {
            resultBox = generateItemizedContainer(articleContainer, button, uuid)
        }

        // Clear the result box for new content
        resultBox.value = '';

        // Construct the message to send
        const message = `${baseMessage}\nTitle:\n${title.textContent}\nContent:\n${textArea.value}`;

        // Send response to Google Gemini API
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse&key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: message }]
                }]
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        // Read the streaming response
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let result = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const decodedChunk = decoder.decode(value, { stream: true });
            const lines = decodedChunk.split('\n').filter(line => line.trim().startsWith('data: '));

            for (const line of lines) {
                const jsonLine = line.slice(6).trim(); // Remove 'data: ' prefix

                if (jsonLine !== '[DONE]') {
                    try {
                        // Check if the chunk is a valid JSON string
                        if (isJsonString(jsonLine)) {
                            const parsed = JSON.parse(jsonLine);
                            const contentChunk = parsed.candidates[0]?.content?.parts[0]?.text || '';
                            result += contentChunk;
                            resultBox.value += contentChunk;
                        } else {
                            console.warn('Skipping invalid JSON chunk:', jsonLine);
                        }
                    } catch (parseError) {
                        console.error('Error parsing JSON chunk:', parseError, jsonLine);
                    }
                }
            }
        }

        // Save the itemized result in localStorage under 'itemizedContentStore'
        addContentToStorage('itemizedContentStore', uuid, result)

        // Update button UI for success
        icon.style.color = 'green'; // Change the icon color to green
        button.onclick = () => toggleItemizedResult(articleContainer, uuid);
    } catch (error) {
        console.error('Error generating itemized content:', error);

        // Display an error message in the articleContainer
        const errorMsg = document.createElement('p');
        errorMsg.textContent = 'Failed to generate bullet points';
        errorMsg.style.color = 'red';
        articleContainer.appendChild(errorMsg);

        // Update button UI for error
        icon.classList.add('error');
        setTimeout(() => {
            icon.classList.remove('error'); // Remove the error state after a delay
        }, 3000);
    } finally {
        // Remove the glow class and enable the button
        icon.classList.remove('glow');
        button.disabled = false;
    }
}

// Helper function to validate JSON string
function isJsonString(str) {
    try {
        JSON.parse(str);
        return true;
    } catch (e) {
        return false;
    }
}

function generateItemizedContainer(articleContainer, itemizeButton, uuid) {
    // Create the container
    const itemizedContainer = document.createElement('div');

    // Create the result box
    const resultBox = document.createElement('textarea');
    resultBox.className = 'styled-textarea'; // Apply the CSS class for styling
    resultBox.readOnly = true;
    resultBox.setAttribute('data-uuid-result', uuid);
    itemizedContainer.appendChild(resultBox);

    // Create button and sentiment container
    const buttonSentimentContainer = document.createElement('div');
    buttonSentimentContainer.style.display = 'flex';
    buttonSentimentContainer.style.alignItems = 'center';
    buttonSentimentContainer.style.justifyContent = 'space-between';

    // Create the sentiment display element
    const sentimentDisplay = document.createElement('span');
    sentimentDisplay.className = 'sentiment-display';

    // Check if sentiment already exists in localStorage
    if (isContentStored('sentimentStore', uuid)) {
        // Retrieve and display the existing sentiment
        const storedSentiment = getStoredData('sentimentStore')[uuid];
        sentimentDisplay.textContent = storedSentiment;
    } else {
        // Call getSentiment and store the result if it doesn't exist
        const textArea = articleContainer.querySelector(`textarea[data-uuid="${uuid}"]`);
        getSentiment(textArea.value).then((sentimentResult) => {
            sentimentDisplay.textContent = sentimentResult;
            addContentToStorage('sentimentStore', uuid, sentimentResult);
        });
    }

    buttonSentimentContainer.appendChild(sentimentDisplay);

    // Create button container
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'button-container';

    // Regenerate button
    const regenerateButton = document.createElement('button');
    regenerateButton.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i>';
    regenerateButton.title = 'Regenerate';
    regenerateButton.onclick = async () => {
        await itemizeContent(articleContainer, itemizeButton, uuid);
    };
    buttonContainer.appendChild(regenerateButton);

    // Copy button
    const copyButton = document.createElement('button');
    copyButton.innerHTML = '<i class="fa-solid fa-clone"></i>';
    copyButton.title = 'Copy to Clipboard';
    copyButton.onclick = () => {
        navigator.clipboard.writeText(resultBox.value)
            .then(() => {
                // Change icon to a tick
                copyButton.innerHTML = '<i class="fa-solid fa-check"></i>';
                
                // Change back to original icon after 2 seconds
                setTimeout(() => {
                    copyButton.innerHTML = '<i class="fa-solid fa-clone"></i>';
                }, 1500);
            })
            .catch(err => console.error('Failed to copy content:', err));
    };
    buttonContainer.appendChild(copyButton);

    // Delete button
    const deleteButton = document.createElement('button');
    deleteButton.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
    deleteButton.title = 'Delete itemization';
    deleteButton.style.color = 'red';
    deleteButton.onclick = () => {
        // Remove itemized container from DOM
        itemizedContainer.remove();

        // Clear the UUID-response pair from localStorage
        removeContentFromStorage('itemizedContentStore', uuid);
        removeContentFromStorage('sentimentStore', uuid);

        // Revert the "Generate Bullet Points" button to its initial state
        const icon = itemizeButton.querySelector('i');
        icon.style.color = ''; // Reset icon color
        itemizeButton.onclick = async () => {
            await itemizeContent(articleContainer, itemizeButton, uuid)
        };
    };
    buttonContainer.appendChild(deleteButton);

    // Append the button container to buttonSentimentContainer
    buttonSentimentContainer.appendChild(buttonContainer);
    itemizedContainer.appendChild(buttonSentimentContainer);
    articleContainer.appendChild(itemizedContainer);

    // Return the container with its elements
    return resultBox;
}

// Function to perform sentiment analysis and return the result as a single line using Google Gemini API
async function getSentiment(textContent) {
    const apiKey = apiKeys.gemini;
    const baseQuestion = 'Perform keyword extraction and sentiment analysis on the following text:\n';
    const format = '\nYour response should have format:\nKeywords: {2-5 keywords}\nAttitude: {sentiment as a word or phrase}';
    const sentimentMessage = baseQuestion + textContent + format;

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: sentimentMessage }]
                }]
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const responseData = await response.json();
        const sentimentResult = responseData.candidates?.[0]?.content?.parts?.[0]?.text || 'N/A';

        return sentimentResult.trim().replace(/\n+/g, "\n");
    } catch (error) {
        console.error('Error generating keyword and sentiment analysis:', error);
        return 'Keywords: N/A\nAttitude: N/A';  // Return a default message in case of error
    }
}


// Function to toggle itemized result display
function toggleItemizedResult(articleContainer, uuid) {
    const resultBox = articleContainer.querySelector(`textarea[data-uuid-result="${uuid}"]`);
    if (resultBox) {
        resultBox.style.display = resultBox.style.display === 'none' ? 'block' : 'none';
    } else {
        // If the box doesn't exist but the itemized result is stored, create it
        const itemizedContentStore = getStoredData('itemizedContentStore');
        if (itemizedContentStore[uuid]) {
            const newResultBox = document.createElement('textarea');
            newResultBox.value = itemizedContentStore[uuid];
            newResultBox.className = 'styled-textarea'; // Apply the CSS class
            newResultBox.readOnly = true;
            newResultBox.setAttribute('data-uuid-result', uuid);
            articleContainer.appendChild(newResultBox);
        }
    }
}

// Function to view all bookmarked articles
function viewBookmarkedArticles() {
    const bookmarks = getStoredData('bookmarks');

    // Convert the bookmarked articles to an array of values (article objects)
    const articles = Object.values(bookmarks);

    if (articles.length > 0) {
        displaySearchResults({ data: articles });
    } else {
        alert('No bookmarked articles found.');
    }
}

// Function to change theme
function toggleTheme() {
    const rootElement = document.documentElement;
    if (rootElement.classList.contains('dark-mode')) {
        rootElement.classList.remove('dark-mode');
        rootElement.classList.add('light-mode');
        localStorage.setItem('theme', 'light');
    } else {
        rootElement.classList.remove('light-mode');
        rootElement.classList.add('dark-mode');
        localStorage.setItem('theme', 'dark');
    }
}

// Function to edit setting
function openSettings() {
    // Create an overlay to disable interactions with the base page
    let overlay = document.createElement('div');
    overlay.id = 'overlay';
    document.body.appendChild(overlay);

    // Create a container for the settings popup
    let container = document.createElement('div');
    container.classList.add('popupContainer');

    // Add form elements, using the existing <h3> as the draggable header
    container.innerHTML = `
        <h3 id="dragHeader">Search Settings</h3>
        <button id="clearSettingsBtn" title="Reset to Default">
            <i class="fa-solid fa-clock-rotate-left fa-lg"></i>
        </button>
        <label for="searchTitle">Search keywords in:</label>
        <div class="checkbox-group">
            <label><input type="checkbox" id="searchTitle" value="title"> Title</label>
            <label><input type="checkbox" id="searchDescription" value="description"> Description</label>
            <label><input type="checkbox" id="searchKeywords" value="keywords"> Keywords</label>
            <label><input type="checkbox" id="searchMainText" value="main_text"> Main Text</label>
        </div>
        <label for="sortTime">Sort results by:</label>
        <div class="radio-group">
            <label>
                <input type="radio" name="sortBy" id="sortTime" value="published_at" ${currentSettings.sortBy === 'published_at' ? 'checked' : ''}>
                Time
            </label>
            <label>
                <input type="radio" name="sortBy" id="sortRel" value="relevance_score" ${currentSettings.sortBy === 'relevance_score' ? 'checked' : ''}>
                Relevance
            </label>
        </div>
        <label for="numResults">Number of search results (Max 25):</label>
        <input type="number" id="numResults" min="1" max="25" value="${currentSettings.numResults}">
        <label for="numSimilar">Number of find similar articles (Max 25):</label>
        <input type="number" id="numSimilar" min="1" max="25" value="${currentSettings.numSimilar}">
        <div class="popup-button-container">
            <button id="confirmBtn">Confirm</button>
            <button id="cancelBtn">Cancel</button>
        </div>
    `;

    document.body.appendChild(container);

    // Pre-check the checkboxes based on current settings
    if (currentSettings.searchIn.includes('title')) document.getElementById('searchTitle').checked = true;
    if (currentSettings.searchIn.includes('description')) document.getElementById('searchDescription').checked = true;
    if (currentSettings.searchIn.includes('keywords')) document.getElementById('searchKeywords').checked = true;
    if (currentSettings.searchIn.includes('main_text')) document.getElementById('searchMainText').checked = true;

    // Make the container draggable by the <h3> header
    dragElement(container, document.querySelector('.popupContainer h3'));

    // Add event listeners
    document.getElementById('confirmBtn').addEventListener('click', () => {
        const selectedOptions = [];
        if (document.getElementById('searchTitle').checked) selectedOptions.push('title');
        if (document.getElementById('searchDescription').checked) selectedOptions.push('description');
        if (document.getElementById('searchKeywords').checked) selectedOptions.push('keywords');
        if (document.getElementById('searchMainText').checked) selectedOptions.push('main_text');

        const numResults = document.getElementById('numResults').value;
        const numSimilar = document.getElementById('numSimilar').value;
        const sortBy = document.querySelector('input[name="sortBy"]:checked').value;

        currentSettings = {
            searchIn: selectedOptions,
            sortBy: sortBy,
            numResults: parseInt(numResults, 10),
            numSimilar: parseInt(numSimilar, 10)
        };

        saveStoredData('searchSettings', currentSettings);
        console.log('Settings saved:', currentSettings);

        // Close the popup and overlay
        document.body.removeChild(container);
        document.body.removeChild(overlay);
    });

    document.getElementById('cancelBtn').addEventListener('click', () => {
        document.body.removeChild(container);
        document.body.removeChild(overlay);
    });

    document.getElementById('clearSettingsBtn').addEventListener('click', () => {
        if (confirm('Are you sure you want to revert to default settings?')) {
            // Delete the stored settings
            currentSettings = defaultSettings
            localStorage.removeItem('searchSettings')

            // Close the menu
            document.body.removeChild(container);
            document.body.removeChild(overlay);
            console.log('Reverted to default settings');
        }
    });
}

// Helper function to check if a string is valid JSON
function isJsonString(str) {
    try {
        JSON.parse(str);
        return true;
    } catch (e) {
        return false;
    }
}
