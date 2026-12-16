// content-wa.js - WhatsApp Data Collector (Fixed)
console.log('📱 WA Content script loaded');

(function() {
    // Idempotency guard: cegah multi-injection & memory leak interval/observer
    if (window.__WA_COLLECTOR_LOADED__) {
        return;
    }
    window.__WA_COLLECTOR_LOADED__ = true;

    // Gunakan IIFE untuk avoid global scope pollution
    let lastUrl = window.location.href;
    let lastData = null;
    let collectTimeout = null;

    console.log('🔄 WA Collector initialized');

    // Function untuk extract data WhatsApp
    function extractWAData() {
        try {
            // NOMOR
            const xpath1 = "//span[starts-with(text(), '~')]";
            // NAMA — dibatasi cuma di dalam conversation-panel-wrapper biar
            // gak kepancing nama dari elemen lain di halaman (mis. sidebar)
            const xpath2 = "//div[@data-testid='conversation-panel-wrapper']//span[starts-with(text(), '~')]";
            // NOMOR DI ATAS
            const xpath2Fallback = "//div[@data-testid='conversation-panel-wrapper']//span[starts-with(text(), '~')]";
            // PESAN
            const xpathText4 = "//div[@class='copyable-text']/div/span[contains(@class, 'selectable-text') and contains(@class, 'copyable-text')]";
            // TANGGAL
            const xpathDate = "(//div[@class='copyable-text'])[1]";

            function getText(xpath) {
                try {
                    const element = document.evaluate(
                        xpath,
                        document,
                        null,
                        XPathResult.FIRST_ORDERED_NODE_TYPE,
                        null
                    ).singleNodeValue;
                    return element ? element.textContent.trim() : "";
                } catch (error) {
                    return "";
                }
            }

            function getAllTexts(xpath) {
                try {
                    const snapshot = document.evaluate(
                        xpath,
                        document,
                        null,
                        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
                        null
                    );
                    const texts = [];
                    for (let i = 0; i < snapshot.snapshotLength; i++) {
                        const node = snapshot.snapshotItem(i);
                        if (node && node.textContent.trim()) {
                            texts.push(node.textContent.trim());
                        }
                    }
                    return texts;
                } catch (error) {
                    return [];
                }
            }

            const text1Raw = getText(xpath1);
            let text2Raw = getText(xpath2);
            if (!text2Raw) text2Raw = getText(xpath2Fallback);

            const text1Clean = text1Raw;
            const text2Clean = text2Raw.replace(/~/g, "");
            const allText4 = getAllTexts(xpathText4);
            const text4Joined = allText4
                .map((text) => text.replace(/\n/g, " - "))
                .join(" - ");

            // Ambil tanggal
            const dateNode = document.evaluate(
                xpathDate,
                document,
                null,
                XPathResult.FIRST_ORDERED_NODE_TYPE,
                null
            ).singleNodeValue;
            let chatDate = "";
            if (dateNode) {
                const attr = dateNode.getAttribute("data-pre-plain-text") || "";
                const match = attr.match(/\[(?:\d{1,2}\.\d{2}),\s*(\d{1,2}\/\d{1,2}\/\d{4})\]/);
                if (match) {
                    chatDate = match[1];
                }
            }

            // Validasi data
            if (!text1Clean && !text2Clean) {
                return null;
            }

            return {
                tanggal: chatDate,
                nama: text2Clean,
                nomor: text1Clean,
                pesan: text4Joined
            };
        } catch (error) {
            console.error('❌ Extract error:', error);
            return null;
        }
    }

    // Function untuk kirim data
    function sendDataToBackground(data) {
        try {
            chrome.runtime.sendMessage({
                action: "waDataCollected",
                data: data
            }, (response) => {
                if (chrome.runtime.lastError) {
                    // Ignore port closed errors
                }
            });
        } catch (error) {
            console.log('Send message error:', error);
        }
    }

    // Function untuk cek data baru
    function isNewData(currentData) {
        if (!lastData) return true;
        
        return (
            currentData.nomor !== lastData.nomor ||
            currentData.pesan !== lastData.pesan ||
            currentData.tanggal !== lastData.tanggal
        );
    }

    // Function utama collect data
    function collectWAData() {
        try {
            const data = extractWAData();
            
            if (data && isNewData(data)) {
                sendDataToBackground(data);
                lastData = data;
            }
        } catch (error) {
            console.error('❌ Collection error:', error);
        }
    }

    // Start auto collection
    function startAutoCollect() {
        // Collect setiap 3 detik
        setInterval(() => {
            collectWAData();
        }, 3000);
        
        // Juga collect sekarang
        setTimeout(collectWAData, 1000);
    }

    // Observe URL changes untuk SPA
    function observeUrlChanges() {
        setInterval(() => {
            if (window.location.href !== lastUrl) {
                lastUrl = window.location.href;
                console.log('🔄 URL changed to:', lastUrl);
                // Delay collection setelah URL change
                clearTimeout(collectTimeout);
                collectTimeout = setTimeout(collectWAData, 2000);
            }
        }, 1000);
    }

    // Observe DOM changes
    function observeDOMChanges() {
        const observer = new MutationObserver((mutations) => {
            let shouldCollect = false;
            
            for (const mutation of mutations) {
                if (mutation.type === 'childList') {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === 1) {
                            // Check jika ini elemen chat baru
                            if (node.classList && (
                                node.classList.contains('copyable-text') ||
                                node.querySelector('.copyable-text')
                            )) {
                                shouldCollect = true;
                                break;
                            }
                        }
                    }
                }
                
                if (shouldCollect) break;
            }
            
            if (shouldCollect) {
                clearTimeout(collectTimeout);
                collectTimeout = setTimeout(collectWAData, 1000);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Initialize
    function init() {
        startAutoCollect();
        observeUrlChanges();
        observeDOMChanges();
        console.log('✅ WA Collector fully initialized');
    }

    // Start ketika DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();