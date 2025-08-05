#target photoshop

// DIAGNOSTIC: Compare Counter PSD vs Working PSD structures
app.displayDialogs = DialogModes.NO;

var scriptFolder = Folder($.fileName).parent;
var logFile = new File(scriptFolder + "/counter_diagnostic.txt");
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

function analyzeParentLayers(doc, psdName) {
    log("🔍 === PARENT PSD STRUCTURE: " + psdName + " ===");
    log("📊 Canvas: " + doc.width.as("px") + "x" + doc.height.as("px") + " px");
    log("📊 Total Layers: " + doc.layers.length);
    
    for (var i = 0; i < doc.layers.length; i++) {
        var lyr = doc.layers[i];
        log("   Layer " + (i+1) + ": '" + lyr.name + "' (" + lyr.kind + ")");
        log("      Visible: " + lyr.visible + ", Opacity: " + lyr.opacity + "%");
        
        if (lyr.kind == LayerKind.SMARTOBJECT) {
            var bounds = lyr.bounds;
            var width = bounds[2].as("px") - bounds[0].as("px");
            var height = bounds[3].as("px") - bounds[1].as("px");
            log("      Size: " + width + "x" + height + " px");
            log("      Position: x=" + bounds[0].as("px") + ", y=" + bounds[1].as("px"));
        } else if (lyr.kind == LayerKind.NORMAL) {
            var bounds = lyr.bounds;
            var width = bounds[2].as("px") - bounds[0].as("px");
            var height = bounds[3].as("px") - bounds[1].as("px");
            log("      Size: " + width + "x" + height + " px");
            log("      Blend Mode: " + lyr.blendMode);
        }
    }
    log("🔍 === END PARENT ANALYSIS ===\n");
}

function deepAnalyzeSmartObject(layer, parentDoc, psdName) {
    log("🔍 === DEEP SMART OBJECT ANALYSIS: " + psdName + " ===");
    log("📂 Smart Object: " + layer.name);
    
    // Get parent context first
    app.activeDocument = parentDoc;
    app.activeDocument.activeLayer = layer;
    
    // Check smart object properties before editing
    try {
        var ref = new ActionReference();
        ref.putIdentifier(charIDToTypeID('Lyr '), layer.id);
        var desc = executeActionGet(ref);
        var smObj = desc.getObjectValue(stringIDToTypeID('smartObject'));
        log("📊 Smart Object Type: " + (smObj.hasKey(stringIDToTypeID('link')) ? "LINKED" : "EMBEDDED"));
    } catch(e) {
        log("⚠️ Could not get smart object properties: " + e);
    }
    
    // Open smart object for editing
    var idEdit = stringIDToTypeID("placedLayerEditContents");
    executeAction(idEdit, new ActionDescriptor(), DialogModes.NO);
    $.sleep(500);

    var soDoc = app.activeDocument;
    log("📂 === INSIDE SMART OBJECT ===");
    log("📊 Canvas: " + soDoc.width.as("px") + "x" + soDoc.height.as("px") + " px");
    log("📊 Color Mode: " + soDoc.mode);
    log("📊 Resolution: " + soDoc.resolution);
    log("📊 Layer Count: " + soDoc.layers.length);
    
    // Analyze each layer inside
    for (var i = 0; i < soDoc.layers.length; i++) {
        var lyr = soDoc.layers[i];
        log("   SO Layer " + (i+1) + ": '" + lyr.name + "' (" + lyr.kind + ")");
        log("      Visible: " + lyr.visible + ", Opacity: " + lyr.opacity + "%");
        log("      Blend Mode: " + lyr.blendMode);
        
        if (lyr.kind == LayerKind.NORMAL || lyr.kind == LayerKind.SMARTOBJECT) {
            try {
                var bounds = lyr.bounds;
                var width = bounds[2].as("px") - bounds[0].as("px");
                var height = bounds[3].as("px") - bounds[1].as("px");
                log("      Size: " + width + "x" + height + " px");
                log("      Position: x=" + bounds[0].as("px") + ", y=" + bounds[1].as("px"));
            } catch(boundsErr) {
                log("      Could not get bounds: " + boundsErr);
            }
        }
        
        // Check for layer effects/styles
        try {
            if (lyr.layerEffects && lyr.layerEffects.length > 0) {
                log("      Layer Effects: YES (" + lyr.layerEffects.length + ")");
            }
        } catch(effectsErr) {
            // Ignore - no effects
        }
    }
    
    // Check document background
    try {
        if (soDoc.backgroundLayer) {
            log("   Background Layer: YES - '" + soDoc.backgroundLayer.name + "'");
        } else {
            log("   Background Layer: NO (transparent)");
        }
    } catch(bgErr) {
        log("   Background Layer: Could not determine");
    }
    
    // Close without changes
    soDoc.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = parentDoc;
    
    log("🔍 === END SMART OBJECT ANALYSIS ===\n");
}

function comparePSDs() {
    log("=== COUNTER PSD vs WORKING PSD COMPARISON ===");
    log("⏰ Analysis started at: " + new Date().toString() + "\n");
    
    // Analyze Counter PSD
    var counterFile = new File(PSD_FOLDER + "AA-Product-Image-Counter-FINAL.psd");
    if (counterFile.exists) {
        var counterDoc = app.open(counterFile);
        analyzeParentLayers(counterDoc, "Counter PSD");
        
        var counterLayers = [];
        findExactLayers(counterDoc, "Change here Print", counterLayers);
        if (counterLayers.length > 0) {
            deepAnalyzeSmartObject(counterLayers[0], counterDoc, "Counter PSD");
        }
        
        counterDoc.close(SaveOptions.DONOTSAVECHANGES);
    }
    
    // Analyze Working PSD (1-Roll for comparison)
    var workingFile = new File(PSD_FOLDER + "AA-Product-Image-1-Roll-FINAL.psd");
    if (workingFile.exists) {
        var workingDoc = app.open(workingFile);
        analyzeParentLayers(workingDoc, "1-Roll PSD (Working)");
        
        var workingLayers = [];
        findExactLayers(workingDoc, "Print", workingLayers);
        if (workingLayers.length > 0) {
            deepAnalyzeSmartObject(workingLayers[0], workingDoc, "1-Roll PSD (Working)");
        }
        
        workingDoc.close(SaveOptions.DONOTSAVECHANGES);
    }
    
    log("=== COMPARISON COMPLETE ===");
    log("⏰ Analysis completed at: " + new Date().toString());
}

// Run the comparison
comparePSDs();
logFile.close();