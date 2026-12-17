const isArray = require('lodash/isArray');
const isGML2 = (version) => version.indexOf("2.") === 0;
const closePolygon = (coords) => {
    if (coords.length >= 3) {
        const first = coords[0];
        const last = coords[coords.length - 1];
        if ((first[0] !== last[0]) || (first[1] !== last[1])) {
            return coords.concat([coords[0]]);
        }
    }
    return coords;
};
const pointElement = (coordinates, srsName, version) => {
    let gmlPoint = '<gml:Point srsDimension="2"';
    const gml2 = isGML2(version);
    gmlPoint += srsName ? ' srsName="' + srsName + '">' : '>';
    if (gml2) {
        gmlPoint += '<gml:coord><X>' + coordinates[0] + '</X><Y>' + coordinates[1] + '</Y></gml:coord>';
    } else {
        gmlPoint += '<gml:pos>' + coordinates.join(" ") + '</gml:pos>';
    }


    gmlPoint += '</gml:Point>';
    return gmlPoint;
};

const polygonElement = (coordinates, srsName, version) => {
    const gml2 = isGML2(version);
    let gmlPolygon = '<gml:Polygon';
    gmlPolygon += srsName ? ' srsName="' + srsName + '">' : '>';

    // ///////////////////////////////////////////////////////////////////////////////////////////////////////
    // Array of LinearRing coordinate array. The first element in the array represents the exterior ring.
    // Any subsequent elements represent interior rings (or holes).
    // ///////////////////////////////////////////////////////////////////////////////////////////////////////

    const normalizedCoords = coordinates.length && isArray(coordinates[0]) && coordinates[0].length && isArray(coordinates[0][0]) ? coordinates : [coordinates];
    normalizedCoords.forEach((element, index) => {
        let coords = closePolygon(element).map((coordinate) => {
            return coordinate[0] + (gml2 ? "," : " ") + coordinate[1];
        });
        const exterior = (gml2 ? "outerBoundaryIs" : "exterior");
        const interior = (gml2 ? "innerBoundaryIs" : "interior");
        gmlPolygon +=
            (index < 1 ? '<gml:' + exterior + '>' : '<gml:' + interior + '>') +
                    '<gml:LinearRing>' +
                    (gml2 ? '<gml:coordinates>' : '<gml:posList>') +
                            coords.join(" ") +
                    (gml2 ? '</gml:coordinates>' : '</gml:posList>') +
                    '</gml:LinearRing>' +
            (index < 1 ? '</gml:' + exterior + '>' : '</gml:' + interior + '>');
    });

    gmlPolygon += '</gml:Polygon>';
    return gmlPolygon;
};
const lineStringElement = (coordinates, srsName, version) => {
    const gml2 = isGML2(version);
    let gml = '<gml:LineString';
    gml += srsName ? ' srsName="' + srsName + '">' : '>';

    // ///////////////////////////////////////////////////////////////////////////////////////////////////////
    // Array of LinearRing coordinate array. The first element in the array represents the exterior ring.
    // Any subsequent elements represent interior rings (or holes).
    // ///////////////////////////////////////////////////////////////////////////////////////////////////////

    let coords = coordinates.map((coordinate) => {
        return coordinate[0] + (gml2 ? "," : " ") + coordinate[1];
    });
    gml += (gml2 ? '<gml:coordinates>' : '<gml:posList>') +
              coords.join(" ") +
                (gml2 ? '</gml:coordinates>' : '</gml:posList>');

    gml += '</gml:LineString>';
    return gml;
};


// GML 3.2 requires a gml:id, unique in the document, on every geometry element.
// The id derives from the geometry, so the same geometry always produces the same filter
// and the components comparing filters do not see a change.
const GML32_GEOMETRY_TAGS = /<gml:(Point|LineString|Polygon|MultiPoint|MultiCurve|MultiSurface)(?=[ >])/g;
const hashCode = (text) => [...text].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) | 0, 7) >>> 0;
const addGMLIds = (gml) => {
    const hash = hashCode(gml).toString(36);
    let index = 0;
    return gml.replace(GML32_GEOMETRY_TAGS, (tag) => `${tag} gml:id="ms-${hash}-${++index}"`);
};

const processGeometry = (version, geometry) => {
    let ogc = '';
    const srsName = geometry.projection || "EPSG:4326";
    switch (geometry.type) {
    case "Point":
        ogc += pointElement(geometry.coordinates,
            srsName, version);
        break;
    case "MultiPoint":
        ogc += '<gml:MultiPoint srsName="' + (geometry.projection || "EPSG:4326") + '">';

        // //////////////////////////////////////////////////////////////////////////
        // Coordinates of a MultiPoint are an array of positions
        // //////////////////////////////////////////////////////////////////////////
        geometry.coordinates.forEach((element) => {
            let point = element;
            if (point) {
                ogc += "<gml:pointMember>";
                ogc += pointElement(point, srsName, version);
                ogc += "</gml:pointMember>";
            }
        });

        ogc += '</gml:MultiPoint>';
        break;
    case "LineString":
        ogc += lineStringElement(geometry.coordinates,
            srsName, version);
        break;
    case "MultiLineString":
        const multyLineTagName = version === "3.2" ? "MultiCurve" : "MultiLineString";
        const lineMemberTagName = version === "3.2" ? "curveMember" : "lineStringMember";

        ogc += `<gml:${multyLineTagName} srsName="${srsName}">`;

        // //////////////////////////////////////////////////////////////////////////
        // Coordinates of a MultiPolygon are an array of Polygon coordinate arrays
        // //////////////////////////////////////////////////////////////////////////
        geometry.coordinates.forEach((element) => {
            if (element) {
                ogc += "<gml:" + lineMemberTagName + ">";
                ogc += lineStringElement(element, srsName, version);
                ogc += "</gml:" + lineMemberTagName + ">";
            }
        });
        ogc += '</gml:' + multyLineTagName + '>';
        break;
    case "Polygon":
        ogc += polygonElement(geometry.coordinates,
            srsName, version);
        break;
    case "MultiPolygon":
        const multyPolygonTagName = version === "3.2" ? "MultiSurface" : "MultiPolygon";
        const polygonMemberTagName = version === "3.2" ? "surfaceMembers" : "polygonMember";

        ogc += `<gml:${multyPolygonTagName} srsName="${srsName}">`;

        // //////////////////////////////////////////////////////////////////////////
        // Coordinates of a MultiPolygon are an array of Polygon coordinate arrays
        // //////////////////////////////////////////////////////////////////////////
        geometry.coordinates.forEach((element) => {
            let polygon = element;
            if (polygon) {
                ogc += "<gml:" + polygonMemberTagName + ">";
                ogc += polygonElement(polygon, srsName, version);
                ogc += "</gml:" + polygonMemberTagName + ">";
            }
        });
        ogc += '</gml:' + multyPolygonTagName + '>';
        break;
    default:
        break;
    }
    return ogc;
};

/**
 * Processes the geometry in geojson format to provide the GML version of it
 * @param  {string} version  GML version
 * @param  {object} geometry the geometry in GeoJSON format
 * @return {string}          the GML version of the Geometry
 */
const processOGCGeometry = (version, geometry) => {
    const gml = processGeometry(version, geometry);
    return version === "3.2" ? addGMLIds(gml) : gml;
};

/**
 * Makes the gml:id values of a document unique. The id of a geometry derives from the geometry,
 * so the same geometry used twice in a request produces the same id twice.
 * @param  {string} xml the document
 * @return {string}     the document, where a repeated id gets a progressive suffix
 */
const uniqueGMLIds = (xml = "") => {
    const seen = {};
    return xml.replace(/ gml:id="([^"]+)"/g, (match, id) => {
        seen[id] = (seen[id] ?? 0) + 1;
        return seen[id] === 1 ? match : ` gml:id="${id}-${seen[id]}"`;
    });
};

module.exports = {
    uniqueGMLIds,
    closePolygon,
    pointElement,
    polygonElement,
    lineStringElement,
    processOGCGeometry
};
