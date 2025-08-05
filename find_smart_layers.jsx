#target photoshop

// Recursively list layers and mark smart objects
function listLayersToFile(container, indent, file) {
    for (var i = 0; i < container.layers.length; i++) {
        var lyr = container.layers[i];
        var typeInfo = (lyr.kind == LayerKind.SMARTOBJECT) ? " [SMART OBJECT]" : "";
        file.writeln(indent + "- " + lyr.name + typeInfo);
        if (lyr.typename === "LayerSet") {
            listLayersToFile(lyr, indent + "  ", file);
        }
    }
}

function processPSD(psdPath, file) {
    var psdFile = new File(psdPath);
    if (!psdFile.exists) {
        file.writeln("⚠️ PSD not found: " + psdPath);
        return;
    }

    var doc = app.open(psdFile);
    file.writeln("\n=== PSD: " + doc.name + " ===");
    listLayersToFile(doc, "", file);
    file.writeln("=== End of Layer List for " + doc.name + " ===\n");

    doc.close(SaveOptions.DONOTSAVECHANGES);
}

function main() {
    // Get script folder
    var scriptFolder = File($.fileName).parent;

    // Define your PSDs
    var psds = [
        "AA-Product-Image-1-Roll-FINAL.psd",
        "AA-Product-Image-Counter-FINAL.psd",
        "AA-Product-Image-Woman-FINAL.psd",
        "AA-Product-Image-4-Rolls-FINAL.psd"
    ];

    // Output file in the same folder as script
    var outFile = new File(scriptFolder + "/smart_layers.txt");
    outFile.encoding = "UTF8";
    outFile.open("w");
    outFile.writeln("=== SMART OBJECT LAYER REPORT FOR ALL PSDs ===\n");

    // Process each PSD
    for (var i = 0; i < psds.length; i++) {
        var path = scriptFolder + "/" + psds[i];
        processPSD(path, outFile);
    }

    outFile.writeln("=== END OF REPORT ===");
    outFile.close();

    alert("Smart layer report saved to: " + outFile.fsName);
}

main();
