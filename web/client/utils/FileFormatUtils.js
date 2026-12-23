/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { head } from 'lodash';

export const getFormatByName = (outF) => {
    const extension = outF.split(/[^\w]/)[1];
    return extension ? {outputFormat: outF, extension: extension.toLowerCase()} : undefined;

};

export const formatToGlyph = {
    json: 'ext-json',
    wmc: 'ext-wmc'
};

export const formatToText = {
    json: 'JSON',
    wmc: 'WMC'
};

export const NETCDF_FORMAT = "application/x-netcdf";

/**
 * Known output formats.
 * `tabular` marks the formats that hold a table of attributes, where the geometry is not needed.
 */
const formats = [{
    outputFormat: "shape-zip",
    extension: "zip"
}, {
    outputFormat: "csv",
    extension: "csv",
    tabular: true
}, {
    outputFormat: "text/csv",
    extension: "csv",
    tabular: true
}, {
    outputFormat: "excel",
    extension: "xls",
    tabular: true
}, {
    outputFormat: "excel2007",
    extension: "xlsx",
    tabular: true
}, {
    outputFormat: "dxf",
    extension: "dxf"
}, {
    outputFormat: "dxf-zip",
    extension: "zip"
}, {
    outputFormat: "application/vnd.google-earth.kml+xml",
    extension: "kml"
}, {
    outputFormat: "application/json",
    extension: "json"
}, {
    outputFormat: "gml3",
    extension: "gml"
}, {
    outputFormat: "GML2",
    extension: "gml"
}, {
    outputFormat: "application/vnd.googlxml",
    extension: "kml"
}, {
    outputFormat: "OGR-CSV",
    extension: "csv",
    tabular: true
}, {
    outputFormat: "OGR-FileGDB",
    extension: "gdb"
}, {
    outputFormat: "OGR-GPKG",
    extension: "gpkg"
}, {
    outputFormat: "OGR-KML",
    extension: "kml"
}, {
    outputFormat: "OGR-MIF",
    extension: "mif"
}, {
    outputFormat: "OGR-TAB",
    extension: "tab"
}, {
    outputFormat: "SHAPE-ZIP",
    extension: "zip"
}, {
    outputFormat: "gml32",
    extension: "gml"
}, {
    outputFormat: "application/x-gpk",
    extension: "gpk"
}, {
    outputFormat: "application/x-netcdf",
    extension: "nc"
}
];

export const getByOutputFormat = (outF) => head(formats.filter(format => format.outputFormat === outF)) || getFormatByName(outF);

/**
 * Tells if an output format holds only a table of attributes (e.g. CSV, Excel).
 * The name is compared ignoring the case, because services list the same format with different cases.
 * @param {string} outF the output format name
 * @returns {boolean} true for a tabular format
 */
export const isTabularFormat = (outF = '') => formats.some(format => format.tabular && format.outputFormat.toLowerCase() === outF.toLowerCase());
