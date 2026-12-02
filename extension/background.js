const configure=()=>chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:false}).catch(console.error);
chrome.runtime.onInstalled.addListener(configure);
chrome.runtime.onStartup.addListener(configure);

// Chrome's automatic side-panel routing can skip the activeTab grant.
// Handle the actual toolbar action and open synchronously within its gesture.
chrome.action.onClicked.addListener(tab=>{
  if(!Number.isInteger(tab.windowId)||tab.windowId<0)return;
  chrome.sidePanel.open({windowId:tab.windowId}).catch(console.error);
});
