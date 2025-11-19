// Enhanced File Parser - Header-based Implementation
// fileParser.js - Updated to use headers instead of fixed columns

/**
 * Enhanced asset name validation
 * Rules:
 * - Must be at least 2 characters
 * - Must contain at least one letter
 * - Allow alphanumeric, spaces, hyphens, underscores, periods, parentheses, forward slashes
 * - Reject common words, component names, quantity indicators
 * - Maximum 50 characters
 */
const isValidAssetName = (name) => {
    if (!name || typeof name !== 'string') {
        return false;
    }
    
    const trimmed = name.trim();
    
    // Length check
    if (trimmed.length < 2 || trimmed.length > 50) {
        return false;
    }
    
    // Must contain at least one letter
    if (!/[a-zA-Z]/.test(trimmed)) {
        return false;
    }
    
    // Reject common non-asset terms
    const rejectPatterns = [
        /^(and|or|the|a|an|in|on|at|by|for|with|to|from)$/i,
        /^[^\w\s-]+$/,
        /^\d+\s*(pcs?|pieces?|units?|qty|quantity)$/i,
        /^(total|sum|subtotal|note|remark|comment)$/i,
        /^(motor|fan|drive|pulley|belt|gearbox|pinion|trunnion)$/i,
    ];
    
    if (rejectPatterns.some(pattern => pattern.test(trimmed))) {
        return false;
    }
    
    // Allow only safe characters
    if (!/^[a-zA-Z0-9\s\-_.()\/]+$/.test(trimmed)) {
        return false;
    }
    
    return true;
};

/**
 * Parse asset names from text using multiple delimiters
 * Supports: semicolon, comma, newline, "and", "&"
 */
const extractAssetNames = (text) => {
    if (!text || typeof text !== 'string') {
        return [];
    }
    
    console.log(`🔍 Parsing: "${text}"`);
    
    // Normalize line endings
    const normalized = text
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .trim();
    
    // Split by multiple delimiters
    const parts = normalized
        .split(/[,;\n]+/)
        .map(part => part.trim())
        .filter(part => part.length > 0);
    
    const validAssets = [];
    
    for (const part of parts) {
        // Handle "and" and "&" connectors
        if (part.toLowerCase().includes(' and ') || part.includes(' & ')) {
            const subParts = part.split(/\s+(?:and|&)\s+/i);
            for (const subPart of subParts) {
                const cleaned = subPart.trim();
                if (isValidAssetName(cleaned)) {
                    validAssets.push(cleaned);
                    console.log(`  ✅ "${cleaned}"`);
                } else {
                    console.log(`  ❌ "${cleaned}" (invalid)`);
                }
            }
        } else {
            if (isValidAssetName(part)) {
                validAssets.push(part);
                console.log(`  ✅ "${part}"`);
            } else {
                console.log(`  ❌ "${part}" (invalid)`);
            }
        }
    }
    
    console.log(`📋 Result: ${validAssets.length} valid assets`);
    return validAssets;
};

/**
 * Detect headers in row 2 and find Machine/Qty columns
 */
const detectHeaders = (dataArray) => {
    console.log('🔍 Detecting headers...');
    
    if (dataArray.length < 2) {
        throw new Error('File must have at least 2 rows (including header row)');
    }
    
    const headerRow = dataArray[1]; // Row 2 (index 1)
    console.log(`📋 Header row (Row 2): [${headerRow.join(', ')}]`);
    
    const headers = headerRow.map((header, index) => ({
        index,
        name: header ? String(header).trim() : '',
        originalName: header
    }));
    
    // Try to auto-detect Machine and Qty columns
    let machineColumnIndex = -1;
    let qtyColumnIndex = -1;
    
    // Look for Machine column (case insensitive)
    // Exclude ID columns and focus on names/descriptions
    const machinePatterns = [
        /^machine$/i, 
        /machine\s*name/i,
        /equipment$/i, 
        /equipment\s*name/i,
        /asset\s*name/i,
        /item\s*name/i, 
        /description/i,
        /^name$/i,
        /product/i,
        /component/i
    ];
    
    // Patterns to exclude (ID columns, codes, etc.)
    const excludePatterns = [
        /id$/i,
        /code$/i,
        /number$/i,
        /ref$/i,
        /reference$/i,
        /#/,
        /key$/i
    ];
    
    for (const header of headers) {
        // Skip if it matches exclude patterns
        if (excludePatterns.some(pattern => pattern.test(header.name))) {
            console.log(`❌ Skipping "${header.name}" - matches exclude pattern`);
            continue;
        }
        
        // Check if it matches machine patterns
        if (machinePatterns.some(pattern => pattern.test(header.name))) {
            machineColumnIndex = header.index;
            console.log(`🎯 Auto-detected Machine column: "${header.name}" (Column ${header.index + 1})`);
            break;
        }
    }
    
    // Look for Qty column (case insensitive)
    const qtyPatterns = [
        /^qty$/i, 
        /^quantity$/i, 
        /^count$/i, 
        /^number$/i, 
        /^amount$/i, 
        /^total$/i,
        /^qte$/i,  // French abbreviation
        /pieces?/i,
        /units?/i,
        /pcs/i
    ];
    
    // Exclude patterns for qty column too
    const qtyExcludePatterns = [
        /price/i,
        /cost/i,
        /value/i,
        /weight/i,
        /length/i,
        /width/i,
        /height/i,
        /id$/i,
        /code$/i,
        /reference$/i
    ];
    
    for (const header of headers) {
        // Skip if it matches exclude patterns
        if (qtyExcludePatterns.some(pattern => pattern.test(header.name))) {
            console.log(`❌ Skipping "${header.name}" for qty - matches exclude pattern`);
            continue;
        }
        
        // Check if it matches qty patterns
        if (qtyPatterns.some(pattern => pattern.test(header.name))) {
            qtyColumnIndex = header.index;
            console.log(`🎯 Auto-detected Qty column: "${header.name}" (Column ${header.index + 1})`);
            break;
        }
    }
    
    return {
        headers,
        machineColumnIndex,
        qtyColumnIndex,
        autoDetected: {
            machine: machineColumnIndex !== -1,
            qty: qtyColumnIndex !== -1
        }
    };
};

/**
 * Parse CSV data array with header detection
 */
const parseCSVData = (dataArray, machineColumnIndex = null, qtyColumnIndex = null) => {
    console.log('📊 Starting CSV parsing with header detection...');
    console.log(`Total rows: ${dataArray.length}`);
    
    if (dataArray.length < 3) {
        throw new Error('CSV must have at least 3 rows (headers + data)');
    }
    
    // Detect headers if column indices not provided
    const headerInfo = detectHeaders(dataArray);
    const finalMachineIndex = machineColumnIndex !== null ? machineColumnIndex : headerInfo.machineColumnIndex;
    const finalQtyIndex = qtyColumnIndex !== null ? qtyColumnIndex : headerInfo.qtyColumnIndex;
    
    if (finalMachineIndex === -1) {
        // Return header info for user selection
        return {
            requiresHeaderSelection: true,
            headers: headerInfo.headers,
            error: 'Could not auto-detect Machine column. Please select the appropriate header.'
        };
    }
    
    if (finalQtyIndex === -1) {
        // Return header info for user selection
        return {
            requiresHeaderSelection: true,
            headers: headerInfo.headers,
            machineColumnIndex: finalMachineIndex,
            error: 'Could not auto-detect Quantity column. Please select the appropriate header.'
        };
    }
    
    console.log(`📍 Using Machine column: ${finalMachineIndex + 1} (${headerInfo.headers[finalMachineIndex]?.name})`);
    console.log(`📍 Using Qty column: ${finalQtyIndex + 1} (${headerInfo.headers[finalQtyIndex]?.name})`);
    
    const assets = [];
    let processedRows = 0;
    
    // Process each row starting from index 2 (row 3 in spreadsheet)
    for (let i = 2; i < dataArray.length; i++) {
        const row = dataArray[i];
        const rowNum = i + 1;
        
        // Skip if row doesn't have enough columns
        if (!row || row.length <= Math.max(finalMachineIndex, finalQtyIndex)) {
            continue;
        }
        
        const machineText = row[finalMachineIndex] ? String(row[finalMachineIndex]).trim() : '';
        const qtyText = row[finalQtyIndex] ? String(row[finalQtyIndex]).trim() : '';
        
        // Skip if no machine text or quantity
        if (!machineText || !qtyText) {
            continue;
        }
        
        // Parse quantity (flexible)
        let quantity = 0;
        if (!isNaN(qtyText)) {
            quantity = parseInt(qtyText);
        } else {
            // Extract numbers from text
            const numbers = qtyText.match(/\d+/);
            quantity = numbers ? parseInt(numbers[0]) : 0;
        }
        
        if (quantity <= 0) {
            continue;
        }
        
        console.log(`\n🔍 Row ${rowNum}: "${machineText}" (Qty: ${quantity})`);
        
        // Parse asset names
        const assetNames = extractAssetNames(machineText);
        
        if (assetNames.length === 0) {
            console.log(`  ⚠️  No valid assets found`);
            continue;
        }
        
        // Log quantity validation
        if (assetNames.length !== quantity) {
            console.log(`  ⚠️  Quantity mismatch: found ${assetNames.length}, expected ${quantity}`);
        } else {
            console.log(`  ✅ Quantity matches!`);
        }
        
        // Add all valid assets (don't skip on quantity mismatch)
        for (const assetName of assetNames) {
            assets.push({
                assetName,
                sourceRow: rowNum,
                originalText: machineText,
                expectedQty: quantity,
                actualQty: assetNames.length
            });
        }
        
        processedRows++;
    }
    
    console.log(`\n✅ CSV parsing complete!`);
    console.log(`📊 Processed ${processedRows} rows`);
    console.log(`🎯 Found ${assets.length} total assets`);
    
    return {
        assets,
        headers: headerInfo.headers,
        machineColumnIndex: finalMachineIndex,
        qtyColumnIndex: finalQtyIndex
    };
};

/**
 * Parse CSV file content - Enhanced manual parsing for embedded newlines
 */
export const parseCSV = (csvText, machineColumnIndex = null, qtyColumnIndex = null) => {
    console.log('📄 Parsing CSV file...');
    console.log('🔧 Using enhanced manual CSV parsing...');
    
    try {
        return parseCSVManually(csvText, machineColumnIndex, qtyColumnIndex);
    } catch (error) {
        console.error('❌ CSV parsing failed:', error);
        throw new Error(`CSV parsing failed: ${error.message}`);
    }
};

/**
 * Enhanced manual CSV parsing that handles embedded newlines properly
 */
const parseCSVManually = (csvText, machineColumnIndex = null, qtyColumnIndex = null) => {
    console.log('🔧 Starting enhanced manual CSV parsing...');
    
    try {
        // Enhanced CSV parsing that handles quoted fields with newlines
        const data = parseCSVAdvanced(csvText);
        
        console.log(`📊 Parsed ${data.length} rows`);
        return parseCSVData(data, machineColumnIndex, qtyColumnIndex);
        
    } catch (error) {
        console.error('❌ Enhanced CSV parsing failed:', error);
        throw new Error(`Enhanced CSV parsing failed: ${error.message}`);
    }
};

/**
 * Advanced CSV parser that handles quoted fields with embedded newlines
 */
const parseCSVAdvanced = (csvText) => {
    const rows = [];
    let currentRow = [];
    let currentField = '';
    let inQuotes = false;
    let i = 0;
    
    while (i < csvText.length) {
        const char = csvText[i];
        const nextChar = csvText[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                // Escaped quote
                currentField += '"';
                i += 2;
                continue;
            } else {
                // Toggle quote state
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            // Field separator
            currentRow.push(currentField.trim());
            currentField = '';
        } else if ((char === '\n' || char === '\r\n') && !inQuotes) {
            // Row separator (only when not in quotes)
            currentRow.push(currentField.trim());
            if (currentRow.some(field => field.length > 0)) {
                rows.push(currentRow);
            }
            currentRow = [];
            currentField = '';
            
            // Skip \r if it's \r\n
            if (char === '\r' && nextChar === '\n') {
                i++;
            }
        } else if (char === '\r' && !inQuotes) {
            // Mac-style line ending
            currentRow.push(currentField.trim());
            if (currentRow.some(field => field.length > 0)) {
                rows.push(currentRow);
            }
            currentRow = [];
            currentField = '';
        } else {
            // Regular character (including newlines inside quotes)
            currentField += char;
        }
        
        i++;
    }
    
    // Handle last field/row
    if (currentField.length > 0 || currentRow.length > 0) {
        currentRow.push(currentField.trim());
        if (currentRow.some(field => field.length > 0)) {
            rows.push(currentRow);
        }
    }
    
    console.log(`🔍 Advanced parser found ${rows.length} rows`);
    
    // Log first few rows for debugging
    console.log('📋 First 5 rows:');
    rows.slice(0, 5).forEach((row, index) => {
        console.log(`  Row ${index + 1}: [${row.length} cols] ${row.map((cell, i) => `"${cell}"`).join(' | ')}`);
    });
    
    return rows;
};

/**
 * Parse Excel file (Enhanced format with header detection)
 */
export const parseExcelEnhancedFormat = (arrayBuffer, machineColumnIndex = null, qtyColumnIndex = null) => {
    console.log('📊 Parsing Excel file (Enhanced format with header detection)...');
    
    if (typeof window.XLSX === 'undefined') {
        throw new Error('Excel library not available. Please use CSV format instead.');
    }
    
    try {
        const workbook = window.XLSX.read(arrayBuffer, { type: 'array' });
        console.log('📋 Available sheets:', workbook.SheetNames);
        
        // Use first sheet or find scope sheet
        let sheetName = workbook.SheetNames[0];
        const scopeSheet = workbook.SheetNames.find(name => 
            name.toLowerCase().includes('step') && 
            name.toLowerCase().includes('2') && 
            name.toLowerCase().includes('scope')
        );
        
        if (scopeSheet) {
            sheetName = scopeSheet;
            console.log(`🎯 Found scope sheet: "${sheetName}"`);
        } else {
            console.log(`📊 Using first sheet: "${sheetName}"`);
        }
        
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = window.XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        
        console.log(`🔍 Sheet has ${jsonData.length} rows`);
        
        return parseCSVData(jsonData, machineColumnIndex, qtyColumnIndex);
        
    } catch (error) {
        console.error('❌ Excel parsing failed:', error);
        throw new Error(`Excel parsing failed: ${error.message}`);
    }
};

/**
 * Parse standard Excel format (Asset Name, Type, Components)
 */
export const parseExcelStandardFormat = (arrayBuffer) => {
    console.log('📊 Parsing Excel file (Standard format)...');
    
    if (typeof window.XLSX === 'undefined') {
        throw new Error('Excel library not available. Please use CSV format instead.');
    }
    
    try {
        const workbook = window.XLSX.read(arrayBuffer, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        
        if (!sheetName) {
            throw new Error('Excel file has no worksheets');
        }
        
        console.log(`📊 Using sheet: "${sheetName}"`);
        
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = window.XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        
        if (jsonData.length < 2) {
            throw new Error('Excel file must have at least a header row and one data row');
        }
        
        const assets = [];
        
        // Process data rows (skip header)
        for (let i = 1; i < jsonData.length; i++) {
            const row = jsonData[i];
            
            if (row.length >= 3) {
                const assetName = row[0] ? String(row[0]).trim() : '';
                const assetType = row[1] ? String(row[1]).trim() : '';
                const componentsStr = row[2] ? String(row[2]).trim() : '';
                
                if (assetName && assetType) {
                    // Parse components
                    const components = componentsStr
                        ? componentsStr.split(/[,;]/).map(c => c.trim()).filter(c => c.length > 0)
                        : ['Motor'];
                    
                    assets.push({
                        assetName,
                        assetType,
                        components
                    });
                }
            }
        }
        
        console.log(`✅ Standard Excel parsing complete!`);
        console.log(`🎯 Found ${assets.length} assets`);
        
        return { assets };
        
    } catch (error) {
        console.error('❌ Standard Excel parsing failed:', error);
        throw new Error(`Standard Excel parsing failed: ${error.message}`);
    }
};

/**
 * Main file parser - determines format and routes to appropriate parser
 */
export const parseFile = async (file, machineColumnIndex = null, qtyColumnIndex = null) => {
    console.log(`\n🚀 PARSING FILE: ${file.name}`);
    console.log(`📁 Size: ${file.size} bytes`);
    console.log(`📋 Type: ${file.type}`);
    
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (event) => {
            try {
                const data = event.target.result;
                let result = {};
                
                console.log(`📖 File read successfully`);
                
                if (file.name.toLowerCase().endsWith('.csv')) {
                    console.log('🔍 Detected: CSV file');
                    result = parseCSV(data, machineColumnIndex, qtyColumnIndex);
                    
                } else if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
                    console.log('🔍 Detected: Excel file');
                    
                    // Check if it looks like a standard format (Asset Name, Type, Components)
                    // vs enhanced format (with Machine and Qty columns)
                    result = parseExcelEnhancedFormat(data, machineColumnIndex, qtyColumnIndex);
                    
                } else {
                    throw new Error('Unsupported file type. Please upload CSV (.csv) or Excel (.xlsx, .xls) files.');
                }
                
                if (result.requiresHeaderSelection) {
                    console.log(`⚠️ Header selection required`);
                    resolve(result);
                    return;
                }
                
                const assets = result.assets || [];
                
                console.log(`\n🎉 PARSING SUCCESS!`);
                console.log(`📊 Total assets: ${assets.length}`);
                
                if (assets.length > 0) {
                    console.log(`\n📋 Sample assets:`);
                    assets.slice(0, 5).forEach((asset, index) => {
                        console.log(`  ${index + 1}. "${asset.assetName}" (Row ${asset.sourceRow || 'N/A'})`);
                    });
                    
                    if (assets.length > 5) {
                        console.log(`  ... and ${assets.length - 5} more`);
                    }
                }
                
                if (assets.length === 0) {
                    throw new Error('No valid assets found in file. Please check the file format and content.');
                }
                
                resolve(result);
                
            } catch (error) {
                console.error('❌ Parsing failed:', error);
                reject(error);
            }
        };
        
        reader.onerror = () => {
            const error = new Error('Failed to read file');
            console.error('❌ File read failed:', error);
            reject(error);
        };
        
        // Choose appropriate read method
        if (file.name.toLowerCase().endsWith('.csv')) {
            console.log('📖 Reading as text...');
            reader.readAsText(file);
        } else {
            console.log('📖 Reading as array buffer...');
            reader.readAsArrayBuffer(file);
        }
    });
};

// Export helper functions
export const detectHeadersInData = detectHeaders;
export const parseAssetNames = extractAssetNames;
export const parseAssetNamesEnhanced = extractAssetNames;
export { isValidAssetName };
