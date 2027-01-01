(function(root){"use strict";
function createBrowserStorageAdapter(storage){
 if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function"||typeof storage.removeItem!=="function")throw Error("Browser Storage API tidak tersedia");
 return Object.freeze({
  kind:"browser-local-storage",
  read(key){return storage.getItem(String(key))},
  write(key,value){storage.setItem(String(key),String(value));return true},
  remove(key){storage.removeItem(String(key));return true},
  getStatus(){try{storage.getItem("__arunika_storage_adapter_probe__");return {available:true,kind:"browser-local-storage"}}catch(error){return {available:false,kind:"browser-local-storage",error:error&&error.message?error.message:"Penyimpanan tidak tersedia"}}}
 });
}
root.ArunikaStorageAdapter={createBrowserStorageAdapter};
})(globalThis);
