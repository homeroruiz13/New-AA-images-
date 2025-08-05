#target photoshop

// 🚫 Disable dialogs
app.displayDialogs = DialogModes.NO;
app.preferences.saveThumbnail = false;

var scriptFolder = Folder($.fileName).parent;
var logFile = new File(scriptFolder + "/aa_mockup_log.txt");
logFile.encoding = "UTF8";
logFile.open("w");
function log(msg) { logFile.writeln(msg); $.writeln(msg); }

var PSD_FOLDER = scriptFolder + "/";
var OUTPUT_FOLDER = new Folder(scriptFolder + "/Output");
if (!OUTPUT_FOLDER.exists) OUTPUT_FOLDER.create();

var TILE_FILE = new File(scriptFolder + "/input_tile.png");
if (!TILE_FILE.exists) { log("❌ input_tile.png not found."); logFile.close(); throw new Error("Missing input tile."); }

var editedDocs = {}; // ✅ Track edited smart objects

function findExactLayers(container, targetName, results) {
    targetName = targetName.toLowerCase();
    for (var i = 0; i < container.layers.length; i++) {
        var lyr = container.layers[i];
        if (lyr.name.toLowerCase() === targetName) results.push(lyr);
        if (lyr.typename === "LayerSet") findExactLayers(lyr, targetName, results);
    }
}

function forceCleanup() {
    log("🧹 Performing cleanup...");
    
    // Force escape any dialogs or tools that might be active
    try {
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(50);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    $.gc(); // Garbage collection
    $.sleep(200); // Reduced wait time
    
    // Close any orphaned documents
    try {
        while (app.documents.length > 1) {
            for (var i = app.documents.length - 1; i >= 1; i--) {
                try {
                    app.documents[i].close(SaveOptions.DONOTSAVECHANGES);
                    log("🗑️ Closed orphaned document: " + i);
                } catch(e) {
                    log("⚠️ Could not close document " + i + ": " + e);
                }
            }
            $.sleep(100); // Reduced wait time
        }
    } catch(e) {
        log("⚠️ Cleanup error: " + e);
    }
}

// ✅ FIXED: Use the same logic for Counter as other working mockups
function replaceTileCounter(layer, tilePath, parentDoc) {
    log("🔧 Counter tile replacement (using standard logic) for layer: " + layer.name);
    
    // Ensure we're working with the right document
    app.activeDocument = parentDoc;
    app.activeDocument.activeLayer = layer;
    
    // Force escape any existing dialogs or modes
    try {
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(100);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    var idEdit = stringIDToTypeID("placedLayerEditContents");
    executeAction(idEdit, new ActionDescriptor(), DialogModes.NO);
    $.sleep(500);

    var soDoc = app.activeDocument;
    var soDocId = soDoc.id;
    var soDocName = soDoc.name;
    
    if (editedDocs[soDocId]) {
        log("⏭ Already edited: " + soDocName);
        soDoc.close(SaveOptions.DONOTSAVECHANGES);
        app.activeDocument = parentDoc;
        return;
    }
    editedDocs[soDocId] = true;
    log("🔹 Editing Counter smart object (standard method): " + soDocName);

    try {
        // Debug: Log smart object info
        log("📊 Smart object canvas: " + soDoc.width.as("px") + "x" + soDoc.height.as("px") + " px");
        log("📊 Smart object layers: " + soDoc.layers.length);
        
        // ✅ FIXED: Clear existing content first (same as standard method)
        try {
            soDoc.selection.selectAll();
            soDoc.selection.clear();
            log("🧹 Cleared existing smart object content");
        } catch(clearErr) {
            log("⚠️ Could not clear existing content: " + clearErr);
        }
        
        // Open and copy the tile
        var tileFile = new File(tilePath);
        log("📂 Opening tile file: " + tilePath);
        var tileDoc = app.open(tileFile);
        log("📊 Tile canvas: " + tileDoc.width.as("px") + "x" + tileDoc.height.as("px") + " px");
        
        tileDoc.selection.selectAll();
        tileDoc.selection.copy();
        log("📋 Copied tile to clipboard");
        tileDoc.close(SaveOptions.DONOTSAVECHANGES);

        // Paste the tile
        log("📥 Pasting tile into smart object...");
        var pasted = soDoc.paste();
        pasted.name = "Placed Tile";
        log("✅ Pasted new tile successfully");

        // Resize to fit the smart object canvas
        var docW = soDoc.width.as("px"), docH = soDoc.height.as("px");
        var w = pasted.bounds[2].as("px") - pasted.bounds[0].as("px");
        var h = pasted.bounds[3].as("px") - pasted.bounds[1].as("px");
        log("📏 Resizing from " + w + "x" + h + " to fit " + docW + "x" + docH);
        
        pasted.resize((docW / w) * 100, (docH / h) * 100, AnchorPosition.MIDDLECENTER);
        pasted.translate(-pasted.bounds[0], -pasted.bounds[1]);
        log("✅ Resized and positioned tile");

        // ✅ FIXED: Flatten the smart object (same as standard method)
        try { 
            soDoc.flatten(); 
            log("🟢 Flattened Counter smart object before saving."); 
        } catch(err) { 
            log("⚠️ Flatten failed: " + err); 
        }

        // Save the smart object
        try {
            soDoc.save();
            $.sleep(200);
            log("💾 Counter smart object saved successfully");
        } catch(e) {
            log("⚠️ Save failed, trying SaveAs: " + e);
            try {
                soDoc.saveAs(soDoc.fullName, new PhotoshopSaveOptions(), true, Extension.LOWERCASE);
                $.sleep(200);
                log("💾 SaveAs succeeded");
            } catch(e2) {
                log("❌ All save attempts failed: " + e2);
            }
        }

        // Close the smart object
        try {
            soDoc.close(SaveOptions.SAVECHANGES);
            $.sleep(200);
            log("🔒 Counter smart object closed successfully");
        } catch(e3) {
            log("⚠️ Close failed: " + e3);
            try {
                soDoc.close(SaveOptions.DONOTSAVECHANGES);
                log("🔒 Force closed without saving");
            } catch(e4) {
                log("❌ Force close also failed: " + e4);
            }
        }

    } catch(overallError) {
        log("❌ Counter tile replacement error: " + overallError);
    }

    // Return to parent document
    $.sleep(200);
    
    try {
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(50);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    try {
        app.activeDocument = parentDoc;
        log("✅ Returned to parent PSD: " + parentDoc.name);
    } catch(e4) {
        log("⚠️ Could not refocus on parent: " + e4);
        try {
            var idEsc2 = charIDToTypeID("Esc ");
            executeAction(idEsc2, new ActionDescriptor(), DialogModes.NO);
            $.sleep(100);
            app.activeDocument = parentDoc;
            log("✅ Escaped and focused parent document");
        } catch(e5) {
            for (var i = 0; i < app.documents.length; i++) {
                if (app.documents[i] === parentDoc) {
                    app.activeDocument = app.documents[i];
                    log("✅ Found and focused parent document");
                    break;
                }
            }
        }
    }

    log("✅ Counter smart object update completed: " + soDocName);
}

function replaceTileStandard(layer, tilePath, parentDoc) {
    log("🔧 Standard tile replacement for layer: " + layer.name);
    
    // Ensure we're working with the right document
    app.activeDocument = parentDoc;
    app.activeDocument.activeLayer = layer;
    
    // Force escape any existing dialogs or modes
    try {
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(100);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    var idEdit = stringIDToTypeID("placedLayerEditContents");
    executeAction(idEdit, new ActionDescriptor(), DialogModes.NO);
    $.sleep(500);

    var soDoc = app.activeDocument;
    var soDocId = soDoc.id;
    var soDocName = soDoc.name;
    
    if (editedDocs[soDocId]) {
        log("⏭ Already edited: " + soDocName);
        soDoc.close(SaveOptions.DONOTSAVECHANGES);
        app.activeDocument = parentDoc;
        return;
    }
    editedDocs[soDocId] = true;
    log("🔹 Editing standard smart object: " + soDocName);

    try {
        // Debug: Log smart object info
        log("📊 Smart object canvas: " + soDoc.width.as("px") + "x" + soDoc.height.as("px") + " px");
        log("📊 Smart object layers: " + soDoc.layers.length);
        
        // Clear existing content first
        try {
            soDoc.selection.selectAll();
            soDoc.selection.clear();
            log("🧹 Cleared existing smart object content");
        } catch(clearErr) {
            log("⚠️ Could not clear existing content: " + clearErr);
        }
        
        // Open and copy the tile
        var tileFile = new File(tilePath);
        log("📂 Opening tile file: " + tilePath);
        var tileDoc = app.open(tileFile);
        log("📊 Tile canvas: " + tileDoc.width.as("px") + "x" + tileDoc.height.as("px") + " px");
        
        tileDoc.selection.selectAll();
        tileDoc.selection.copy();
        log("📋 Copied tile to clipboard");
        tileDoc.close(SaveOptions.DONOTSAVECHANGES);

        // Paste the tile
        log("📥 Pasting tile into smart object...");
        var pasted = soDoc.paste();
        pasted.name = "Placed Tile";
        log("✅ Pasted new tile successfully");

        // Resize to fit the smart object canvas
        var docW = soDoc.width.as("px"), docH = soDoc.height.as("px");
        var w = pasted.bounds[2].as("px") - pasted.bounds[0].as("px");
        var h = pasted.bounds[3].as("px") - pasted.bounds[1].as("px");
        log("📏 Resizing from " + w + "x" + h + " to fit " + docW + "x" + docH);
        
        pasted.resize((docW / w) * 100, (docH / h) * 100, AnchorPosition.MIDDLECENTER);
        pasted.translate(-pasted.bounds[0], -pasted.bounds[1]);
        log("✅ Resized and positioned tile");

        try { 
            soDoc.flatten(); 
            log("🟢 Flattened smart object before saving."); 
        } catch(err) { 
            log("⚠️ Flatten failed: " + err); 
        }

        // Save
        try {
            soDoc.save();
            $.sleep(200);
            log("💾 Smart object saved successfully");
        } catch(e) {
            log("⚠️ Save failed, trying SaveAs: " + e);
            try {
                soDoc.saveAs(soDoc.fullName, new PhotoshopSaveOptions(), true, Extension.LOWERCASE);
                $.sleep(200);
                log("💾 SaveAs succeeded");
            } catch(e2) {
                log("❌ All save attempts failed: " + e2);
            }
        }

        // Close
        try {
            soDoc.close(SaveOptions.SAVECHANGES);
            $.sleep(200);
            log("🔒 Smart object closed successfully");
        } catch(e3) {
            log("⚠️ Close failed: " + e3);
            try {
                soDoc.close(SaveOptions.DONOTSAVECHANGES);
                log("🔒 Force closed without saving");
            } catch(e4) {
                log("❌ Force close also failed: " + e4);
            }
        }

    } catch(overallError) {
        log("❌ Overall tile replacement error: " + overallError);
    }

    // Return to parent document
    $.sleep(200);
    
    try {
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(50);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    try {
        app.activeDocument = parentDoc;
        log("✅ Returned to parent PSD: " + parentDoc.name);
    } catch(e4) {
        log("⚠️ Could not refocus on parent: " + e4);
        try {
            var idEsc2 = charIDToTypeID("Esc ");
            executeAction(idEsc2, new ActionDescriptor(), DialogModes.NO);
            $.sleep(100);
            app.activeDocument = parentDoc;
            log("✅ Escaped and focused parent document");
        } catch(e5) {
            for (var i = 0; i < app.documents.length; i++) {
                if (app.documents[i] === parentDoc) {
                    app.activeDocument = app.documents[i];
                    log("✅ Found and focused parent document");
                    break;
                }
            }
        }
    }

    log("✅ Smart object update completed: " + soDocName);
}

function processPSD(psdPath, tilePath, outputPath, targetLayerName) {
    log("🎯 === STARTING PSD PROCESSING: " + psdPath + " ===");
    
    var psdFile = new File(psdPath);
    if (!psdFile.exists) { 
        log("❌ PSD not found: " + psdPath); 
        return false; 
    }

    // Quick cleanup before opening new document
    forceCleanup();

    log("📂 Opening PSD: " + psdPath);
    var doc = app.open(psdFile);
    $.sleep(500);

    var docName = doc.name;
    log("✅ Successfully opened: " + docName);

    editedDocs = {}; // Reset tracking per PSD
    var layers = [];
    findExactLayers(doc, targetLayerName, layers);
    
    if (layers.length === 0) { 
        log("❌ Target smart object not found: " + targetLayerName); 
        doc.close(SaveOptions.DONOTSAVECHANGES); 
        return false; 
    }

    log("🎯 Found " + layers.length + " target smart object(s): " + targetLayerName);
    
    // ✅ USE IDENTICAL LOGIC FOR ALL FILES - NO SPECIAL COUNTER HANDLING
    log("🔍 Using standard logic for ALL files (including Counter)");
    
    for (var i = 0; i < layers.length; i++) {
        log("🔄 Processing layer " + (i + 1) + "/" + layers.length);
        
        // Use standard logic for ALL files
        replaceTileStandard(layers[i], tilePath, doc);
        
        // Ensure we're back on the main document
        try { 
            app.activeDocument = doc; 
            log("✅ Confirmed focus on main document: " + docName);
        } catch(e) { 
            log("⚠️ Could not refocus on PSD: " + e); 
        }
        
        $.sleep(300);
    }

    // Export with enhanced error handling
    log("📤 Starting export to: " + outputPath);
    var saveFile = new File(outputPath);
    var opts = new ExportOptionsSaveForWeb(); 
    opts.format = SaveDocumentType.PNG; 
    opts.PNG8 = false; 
    opts.quality = 100;
    
    try { 
        // Final check - make sure we're on the right document
        app.activeDocument = doc;
        $.sleep(200);
        
        doc.exportDocument(saveFile, ExportType.SAVEFORWEB, opts); 
        log("💾 ✅ Successfully exported: " + outputPath); 
    } catch(expErr) { 
        log("❌ Export failed: " + expErr); 
        return false;
    }

    // Close document
    try { 
        doc.close(SaveOptions.DONOTSAVECHANGES); 
        log("🔒 Document closed: " + docName);
    } catch(e) { 
        log("⚠️ Close failed: " + e); 
        try {
            doc.close(SaveOptions.SAVECHANGES);
            log("🔒 Force closed with changes");
        } catch(e2) {
            log("❌ Force close failed: " + e2);
        }
    }
    
    // Quick cleanup after processing
    $.sleep(300);
    $.gc();
    
    log("🎯 === COMPLETED PSD PROCESSING: " + docName + " ===");
    return true;
}

function main() {
    log("=== AA Four Mockups FIXED COUNTER VERSION ===");
    log("⏰ Script started at: " + new Date().toString());
    
    // Force disable any active tools or dialogs at start
    try {
        app.displayDialogs = DialogModes.NO;
        var idEsc = charIDToTypeID("Esc ");
        executeAction(idEsc, new ActionDescriptor(), DialogModes.NO);
        $.sleep(100);
    } catch(e) { /* Ignore if no dialog to escape */ }
    
    var psds = [
        {file: "AA-Product-Image-1-Roll-FINAL.psd", layer: "Print", out: "1-Roll.png"},
        {file: "AA-Product-Image-Counter-FINAL.psd", layer: "Change here Print", out: "Counter.png"},
        {file: "AA-Product-Image-Woman-FINAL.psd", layer: "Change here", out: "Woman.png"},
        {file: "AA-Product-Image-4-Rolls-FINAL.psd", layer: "Change print here", out: "4-Rolls.png"}
    ];

    var successCount = 0;
    var totalFiles = psds.length;

    for (var i = 0; i < psds.length; i++) {
        var p = psds[i];
        log("🚀 === PROCESSING FILE " + (i + 1) + "/" + totalFiles + ": " + p.file + " ===");
        
        var success = processPSD(PSD_FOLDER + p.file, TILE_FILE.fsName, OUTPUT_FOLDER + "/" + p.out, p.layer);
        
        if (success) {
            successCount++;
            log("✅ Successfully processed: " + p.file);
        } else {
            log("❌ Failed to process: " + p.file);
        }
        
        // Quick cleanup between files
        if (i < psds.length - 1) {
            log("⏱️ Waiting 1 second before next file...");
            $.sleep(1000);
            forceCleanup();
        }
    }

    log("📊 === FINAL RESULTS ===");
    log("✅ Successfully processed: " + successCount + "/" + totalFiles + " files");
    log("⏰ Script completed at: " + new Date().toString());
    
    // Final cleanup
    forceCleanup();
    
    log("=== Script Completed ===");
    log("📄 Script completed successfully - Ready for Photoshop to close");
    
    // Close log file before attempting to quit
    logFile.close();
    
    // Give Python time to read the completion signal
    $.sleep(2000);
    
    // Attempt to quit Photoshop automatically
    try {
        try {
            app.quit();
        } catch(e1) {
            try {
                var idQuit = charIDToTypeID("quit");
                var quitDesc = new ActionDescriptor();
                quitDesc.putEnumerated(charIDToTypeID("Svng"), charIDToTypeID("YsNt"), charIDToTypeID("N   "));
                executeAction(idQuit, quitDesc, DialogModes.NO);
            } catch(e2) {
                try {
                    var idExit = stringIDToTypeID("exit");
                    executeAction(idExit, new ActionDescriptor(), DialogModes.NO);
                } catch(e3) {
                    // If all methods fail, Python will handle it
                }
            }
        }
    } catch (e) {
        // If quit fails, Python will handle it
    }
}

main();