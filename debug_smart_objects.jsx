#target photoshop

// DEBUG SCRIPT: Analyze what's actually inside each smart object
app.displayDialogs = DialogModes.NO;

var scriptFolder = Folder($.fileName).parent;
var logFile = new File(scriptFolder + "/debug_smart_objects.txt");
logFile.encoding = "UTF8";
logFile.open("w");
function log(msg) { logFile.writeln(msg); $.writeln(msg); }

var PSD_FOLDER = scriptFolder + "/";

function findExactLayers(container, targetName, results) {
    targetName = targetName.toLowerCase();
    for (var i = 0; i < container.layers.length; i++) {
        var lyr = container.layers[i];
        if (lyr.name.toLowerCase() === targetName) results.push(lyr);
        if (lyr.typename === "LayerSet") findExactLayers(lyr, targetName, results);
    }
}

function analyzeSmartObject(layer, parentDoc, psdName) {
    log("🔍 === ANALYZING SMART OBJECT in " + psdName + " ===");
    log("📂 Smart Object Name: " + layer.name);
    log("📂 Smart Object Kind: " + layer.kind);
    
    // Ensure we're working with the right document
    app.activeDocument = parentDoc;
    app.activeDocument.activeLayer = layer;
    
    // Get smart object info without opening it
    try {
        var ref = new ActionReference();
        ref.putIdentifier(charIDToTypeID('Lyr '), layer.id);
        var desc = executeActionGet(ref);
        var smObj = desc.getObjectValue(stringIDToTypeID('smartObject'));
        
        log("📊 Smart Object Type: " + (smObj.hasKey(stringIDToTypeID('link')) ? "LINKED" : "EMBEDDED"));
        
        if (smObj.hasKey(stringIDToTypeID('link'))) {
            try {
                var linkPath = smObj.getPath(stringIDToTypeID('link'));
                log("🔗 Linked to: " + linkPath);
            } catch(e) {
                log("⚠️ Could not get link path: " + e);
            }
        }
        
        // Get dimensions
        var bounds = layer.bounds;
        var width = bounds[2].as("px") - bounds[0].as("px");
        var height = bounds[3].as("px") - bounds[1].as("px");
        log("📏 Smart Object Size: " + width + "x" + height + " px");
        log("📍 Smart Object Position: x=" + bounds[0].as("px") + ", y=" + bounds[1].as("px"));
        
    } catch(infoErr) {
        log("⚠️ Could not get smart object info: " + infoErr);
    }
    
    // Now open the smart object to see what's inside
    try {
        var idEdit = stringIDToTypeID("placedLayerEditContents");
        executeAction(idEdit, new ActionDescriptor(), DialogModes.NO);
        $.sleep(500);

        var soDoc = app.activeDocument;
        log("📂 === INSIDE SMART OBJECT ===");
        log("📊 Internal Canvas Size: " + soDoc.width.as("px") + "x" + soDoc.height.as("px") + " px");
        log("📊 Internal Layer Count: " + soDoc.layers.length);
        log("📊 Internal Color Mode: " + soDoc.mode);
        log("📊 Internal Resolution: " + soDoc.resolution);
        
        // List all layers inside
        for (var i = 0; i < soDoc.layers.length; i++) {
            var lyr = soDoc.layers[i];
            log("   Layer " + (i+1) + ": '" + lyr.name + "' (" + lyr.kind + ") - Visible: " + lyr.visible);
            
            if (lyr.kind == LayerKind.NORMAL) {
                var lyrbounds = lyr.bounds;
                var lyrwidth = lyrbounds[2].as("px") - lyrbounds[0].as("px");
                var lyrheight = lyrbounds[3].as("px") - lyrbounds[1].as("px");
                log("      Size: " + lyrwidth + "x" + lyrheight + " px");
            }
        }
        
        // Check if there are any layer groups/folders
        var groupCount = 0;
        for (var j = 0; j < soDoc.layers.length; j++) {
            if (soDoc.layers[j].typename === "LayerSet") {
                groupCount++;
                log("   📁 Group: '" + soDoc.layers[j].name + "' with " + soDoc.layers[j].layers.length + " layers");
            }
        }
        log("📁 Total Groups: " + groupCount);
        
        // Close without saving
        soDoc.close(SaveOptions.DONOTSAVECHANGES);
        log("🔒 Smart object analysis complete");
        
        // Return to parent
        app.activeDocument = parentDoc;
        
    } catch(analyzeErr) {
        log("❌ Could not analyze smart object contents: " + analyzeErr);
    }
    
    log("🔍 === END ANALYSIS ===\n");
}

function debugPSD(psdPath, targetLayerName) {
    log("🎯 === DEBUGGING PSD: " + psdPath + " ===");
    
    var psdFile = new File(psdPath);
    if (!psdFile.exists) { 
        log("❌ PSD not found: " + psdPath); 
        return; 
    }

    var doc = app.open(psdFile);
    var docName = doc.name;
    log("✅ Opened: " + docName);
    log("📊 Main Canvas: " + doc.width.as("px") + "x" + doc.height.as("px") + " px");
    log("📊 Main Layer Count: " + doc.layers.length);

    var layers = [];
    findExactLayers(doc, targetLayerName, layers);
    
    if (layers.length === 0) { 
        log("❌ Target smart object not found: " + targetLayerName); 
    } else {
        log("🎯 Found " + layers.length + " target smart object(s): " + targetLayerName);
        
        for (var i = 0; i < layers.length; i++) {
            analyzeSmartObject(layers[i], doc, docName);
        }
    }

    doc.close(SaveOptions.DONOTSAVECHANGES);
    log("🔒 Closed: " + docName + "\n");
}

function main() {
    log("=== SMART OBJECT DEBUG ANALYSIS ===");
    log("⏰ Analysis started at: " + new Date().toString() + "\n");
    
    var psds = [
        {file: "AA-Product-Image-1-Roll-FINAL.psd", layer: "Print"},
        {file: "AA-Product-Image-Counter-FINAL.psd", layer: "Change here Print"},
        {file: "AA-Product-Image-Woman-FINAL.psd", layer: "Change here"},
        {file: "AA-Product-Image-4-Rolls-FINAL.psd", layer: "Change print here"}
    ];

    for (var i = 0; i < psds.length; i++) {
        var p = psds[i];
        debugPSD(PSD_FOLDER + p.file, p.layer);
    }

    log("=== DEBUG ANALYSIS COMPLETE ===");
    log("⏰ Analysis completed at: " + new Date().toString());
    
    logFile.close();
}

main();