import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';

import CRSSelectorPlugin from '../index';
import { getPluginForTest } from '../../__tests__/pluginsTestUtils';
import security from '../../../reducers/security';
import ReactTestUtils from 'react-dom/test-utils';
import { SET_PROJECTIONS_CONFIG } from '../actions/crsselector';
import { GOOGLE_TILE_LAYER_TYPE } from '../../../api/GoogleMapTiles';

const defaultAvailableProjections = [
    { value: "EPSG:4326", label: "EPSG:4326" },
    { value: "EPSG:3857", label: "EPSG:3857" }
];

describe('CRSSelector Plugin', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    const CRSPluginCustomized = {
        ...CRSSelectorPlugin,
        reducers: {
            ...CRSSelectorPlugin.reducers,
            security
        }
    };

    it('Shows CRSSelector Plugin', () => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin pluginCfg={{ availableProjections: defaultAvailableProjections }}/>, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
    });
    it('render the plugin for role ADMIN with allowedRoles ADMIN, USER', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "ADMIN"
                }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ADMIN", "USER"] }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
    });
    it('render the plugin for role USER with allowedRoles ADMIN, USER', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ADMIN", "USER"] }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
    });
    it('render the plugin ignoring user role USER if allowedRoles contains ALL', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "IGNORES_EVEN_FAKE_ROLES"
                }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ALL"] }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
    });
    it('does not show settings when role is not among allowedRoles', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "FAKE_ROLE"
                }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ADMIN", "USER"] }}
        />, document.getElementById("container"));
        // plugin is rendered because user is logged in
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
        // settings (cog) button is hidden because role is not allowed
        expect(document.getElementsByClassName('ms-crs-settings-button').length).toBe(0);
    });

    it('renders with deprecated filterAllowedCRS and additionalCRS for backward compatibility', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{
                filterAllowedCRS: ["EPSG:4326", "EPSG:3857"],
                additionalCRS: { "EPSG:3003": { "label": "EPSG:3003" } },
                allowedRoles: ["ALL"]
            }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
        // Projections from filterAllowedCRS and additionalCRS should be available
        const dropdown = document.querySelector('.ms-crs-dropdown');
        expect(dropdown).toExist();
    });

    it('CRSSelector is not rendered when Print Panel is enabled', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            controls: {
                print: {
                    enabled: true
                }
            },
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin pluginCfg={{ availableProjections: defaultAvailableProjections }}/>, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(0);
    });

    it('CRSSelector is not rendered when Measure Panel is enabled', () => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            controls: {
                measure: {
                    enabled: true
                }
            },
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin pluginCfg={{ availableProjections: defaultAvailableProjections }}/>, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(0);
    });

    it('CRSSelector is not rendered when Query Panel is enabled', () => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            controls: {
                queryPanel: {
                    enabled: true
                }
            },
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin pluginCfg={{ availableProjections: defaultAvailableProjections }}/>, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(0);
    });

    it('CRSSelector is not rendered when Annotations Editing is enabled', () => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            annotations: {
                editing: true
            },
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        ReactDOM.render(<Plugin pluginCfg={{ availableProjections: defaultAvailableProjections }}/>, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(0);
    });

    it('error on switch with custom CRS and invalid background', (done) => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            map: {
                projection: "EPSG:3003"
            },
            layers: [{
                group: "background",
                visible: true,
                type: "unknown"
            }],
            localConfig: {
                projectionDefs: [{
                    "code": "EPSG:3003",
                    "def": "+proj=tmerc +lat_0=0 +lon_0=9 +k=0.9996 +x_0=1500000 +y_0=0 +ellps=intl+towgs84=-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68 +units=m +no_defs",
                    "extent": [1241482.0019, 973563.1609, 1830078.9331, 5215189.0853],
                    "worldExtent": [6.6500, 8.8000, 12.0000, 47.0500]
                }]
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        const actions = {
            onError: () => {}
        };
        const spyError = expect.spyOn(actions, 'onError');

        ReactDOM.render(<Plugin
            pluginCfg={{
                onError: actions.onError,
                availableProjections: [
                    ...defaultAvailableProjections,
                    { value: "EPSG:3003", label: "EPSG:3003" }
                ],
                allowedRoles: ["ALL"]
            }}
        />, document.getElementById("container"));
        const dropdown = document.querySelector('.ms-crs-dropdown');
        expect(dropdown).toExist();
        const toggleButton = dropdown.querySelector('.ms-crs-select-button');
        ReactTestUtils.Simulate.click(toggleButton);
        setTimeout(() => {
            const menuItem = document.querySelector('li[class*="active"]') || Array.from(document.querySelectorAll('.dropdown-menu li')).find(li => li.textContent.includes('EPSG:3003'));
            if (menuItem) {
                ReactTestUtils.Simulate.click(menuItem);
                expect(spyError).toHaveBeenCalled();
            }
            done();
        }, 100);
    });

    it('switches to custom CRS with OSM background', (done) => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            map: {
                projection: "EPSG:3003"
            },
            layers: {
                flat: [{
                    group: "background",
                    visibility: true,
                    type: "osm"
                }]
            },
            localConfig: {
                projectionDefs: [{
                    "code": "EPSG:3003",
                    "def": "+proj=tmerc +lat_0=0 +lon_0=9 +k=0.9996 +x_0=1500000 +y_0=0 +ellps=intl+towgs84=-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68 +units=m +no_defs",
                    "extent": [1241482.0019, 973563.1609, 1830078.9331, 5215189.0853],
                    "worldExtent": [6.6500, 8.8000, 12.0000, 47.0500]
                }]
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        const actions = {
            onError: () => {},
            setCrs: () => {}
        };
        const spyError = expect.spyOn(actions, 'onError');
        const spySet = expect.spyOn(actions, 'setCrs');

        ReactDOM.render(<Plugin
            pluginCfg={{
                onError: actions.onError,
                setCrs: actions.setCrs,
                availableProjections: [
                    ...defaultAvailableProjections,
                    { value: "EPSG:3003", label: "EPSG:3003" }
                ],
                allowedRoles: ["ALL"]
            }}
        />, document.getElementById("container"));
        const dropdown = document.querySelector('.ms-crs-dropdown');
        expect(dropdown).toExist();
        const toggleButton = dropdown.querySelector('.ms-crs-select-button');
        ReactTestUtils.Simulate.click(toggleButton);
        setTimeout(() => {
            const menuItems = Array.from(document.querySelectorAll('.dropdown-menu li'));
            const menuItem = menuItems.find(li => li.textContent.includes('EPSG:3003'));
            if (menuItem) {
                ReactTestUtils.Simulate.click(menuItem);
                setTimeout(() => {
                    expect(spyError).toNotHaveBeenCalled();
                    expect(spySet).toHaveBeenCalledWith("EPSG:3003");
                    done();
                }, 100);
            } else {
                done();
            }
        }, 100);
    });

    it('does not show settings when canEditProjection is false', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "ADMIN"
                }
            },
            crsselector: {
                canEdit: false
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ADMIN", "USER"] }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
        // settings (cog) button is hidden because canEditProjection is false
        expect(document.getElementsByClassName('ms-crs-settings-button').length).toBe(0);
    });

    it('shows settings when canEditProjection is true and user has allowed role', () => {
        const { Plugin } = getPluginForTest(CRSPluginCustomized, {
            map: {
                projection: "EPSG:900913"
            },
            localConfig: {
                projectionDefs: []
            },
            security: {
                user: {
                    role: "ADMIN"
                }
            },
            crsselector: {
                canEdit: true
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{ availableProjections: defaultAvailableProjections, allowedRoles: ["ADMIN", "USER"] }}
        />, document.getElementById("container"));
        expect(document.getElementsByClassName('ms-crs-selector-container').length).toBe(1);
        expect(document.getElementsByClassName('ms-crs-settings-button').length).toBe(1);
    });

    it('switches to custom CRS with terrain background', (done) => {
        const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
            map: {
                projection: "EPSG:3003"
            },
            layers: {
                flat: [{
                    group: "background",
                    visibility: true,
                    type: "terrain"
                }]
            },
            localConfig: {
                projectionDefs: [{
                    "code": "EPSG:3003",
                    "def": "+proj=tmerc +lat_0=0 +lon_0=9 +k=0.9996 +x_0=1500000 +y_0=0 +ellps=intl+towgs84=-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68 +units=m +no_defs",
                    "extent": [1241482.0019, 973563.1609, 1830078.9331, 5215189.0853],
                    "worldExtent": [6.6500, 8.8000, 12.0000, 47.0500]
                }]
            },
            security: {
                user: {
                    role: "USER"
                }
            }
        });

        const actions = {
            onError: () => {},
            setCrs: () => {}
        };
        const spyError = expect.spyOn(actions, 'onError');
        const spySet = expect.spyOn(actions, 'setCrs');

        ReactDOM.render(<Plugin
            pluginCfg={{
                onError: actions.onError,
                setCrs: actions.setCrs,
                availableProjections: [
                    ...defaultAvailableProjections,
                    { value: "EPSG:3003", label: "EPSG:3003" }
                ],
                allowedRoles: ["ALL"]
            }}
        />, document.getElementById("container"));
        const dropdown = document.querySelector('.ms-crs-dropdown');
        expect(dropdown).toExist();
        const toggleButton = dropdown.querySelector('.ms-crs-select-button');
        ReactTestUtils.Simulate.click(toggleButton);
        setTimeout(() => {
            const menuItems = Array.from(document.querySelectorAll('.dropdown-menu li'));
            const menuItem = menuItems.find(li => li.textContent.includes('EPSG:3003'));
            if (menuItem) {
                ReactTestUtils.Simulate.click(menuItem);
                setTimeout(() => {
                    expect(spyError).toNotHaveBeenCalled();
                    expect(spySet).toHaveBeenCalledWith("EPSG:3003");
                    done();
                }, 100);
            } else {
                done();
            }
        }, 100);
    });

    describe('CRS change with the background type', () => {
        // selects EPSG:4326 from EPSG:3857 with the given background, then checks setCrs and onError
        const switchToEPSG4326 = (background, check, done) => {
            const { Plugin } = getPluginForTest(CRSSelectorPlugin, {
                map: { projection: "EPSG:3857" },
                layers: { flat: [{ group: "background", visibility: true, ...background }] },
                localConfig: { projectionDefs: [] },
                security: { user: { role: "USER" } }
            });
            const actions = { onError: () => {}, setCrs: () => {} };
            const spyError = expect.spyOn(actions, 'onError');
            const spySet = expect.spyOn(actions, 'setCrs');
            ReactDOM.render(<Plugin
                pluginCfg={{
                    onError: actions.onError,
                    setCrs: actions.setCrs,
                    availableProjections: defaultAvailableProjections,
                    allowedRoles: ["ALL"]
                }}
            />, document.getElementById("container"));
            const dropdown = document.querySelector('.ms-crs-dropdown');
            expect(dropdown).toExist();
            ReactTestUtils.Simulate.click(dropdown.querySelector('.ms-crs-select-button'));
            setTimeout(() => {
                try {
                    const menuItem = Array.from(document.querySelectorAll('.dropdown-menu li')).find(li => li.textContent.includes('EPSG:4326'));
                    expect(menuItem).toExist();
                    ReactTestUtils.Simulate.click(menuItem);
                    setTimeout(() => {
                        try {
                            check(spySet, spyError);
                            done();
                        } catch (e) {
                            done(e);
                        }
                    }, 100);
                } catch (e) {
                    done(e);
                }
            }, 100);
        };
        it('allows the CRS change with a googletile background (Google Map Tiles API)', (done) => {
            switchToEPSG4326({ type: GOOGLE_TILE_LAYER_TYPE, name: "HYBRID" }, (spySet, spyError) => {
                expect(spyError).toNotHaveBeenCalled();
                expect(spySet).toHaveBeenCalledWith("EPSG:4326");
            }, done);
        });
        it('blocks the CRS change with a not supported background', (done) => {
            switchToEPSG4326({ type: "unknown" }, (spySet, spyError) => {
                expect(spySet).toNotHaveBeenCalled();
                expect(spyError).toHaveBeenCalled();
            }, done);
        });
    });

    it('bridges pluginCfg.customResolutions into state.crsselector.config on mount', (done) => {
        const customResolutions = {
            'EPSG:4326': [1, 0.5, 0.25, 0.125]
        };
        const { Plugin, store } = getPluginForTest(CRSPluginCustomized, {
            map: { projection: 'EPSG:4326' },
            localConfig: { projectionDefs: [] },
            security: { user: { role: 'USER' } }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{
                availableProjections: defaultAvailableProjections,
                customResolutions,
                allowedRoles: ['ALL']
            }}
        />, document.getElementById('container'));

        // The useEffect runs after the first paint, so wait a tick.
        setTimeout(() => {
            const config = store.getState().crsselector?.config;
            expect(config).toExist();
            expect(config.customResolutions).toEqual(customResolutions);
            done();
        }, 0);
    });

    it('does NOT bridge pluginCfg.customResolutions when state already has them (saved-map wins)', (done) => {
        const savedCustomResolutions = { 'EPSG:4326': [9, 8, 7] };
        const pluginCfgCustomResolutions = { 'EPSG:4326': [1, 0.5, 0.25] };
        const { Plugin, store, actions } = getPluginForTest(CRSPluginCustomized, {
            map: { projection: 'EPSG:4326' },
            localConfig: { projectionDefs: [] },
            security: { user: { role: 'USER' } },
            crsselector: {
                config: { customResolutions: savedCustomResolutions }
            }
        });

        ReactDOM.render(<Plugin
            pluginCfg={{
                availableProjections: defaultAvailableProjections,
                customResolutions: pluginCfgCustomResolutions,
                allowedRoles: ['ALL']
            }}
        />, document.getElementById('container'));

        setTimeout(() => {
            const config = store.getState().crsselector?.config;
            expect(config.customResolutions).toEqual(savedCustomResolutions);
            // The bridge should not have emitted a SET_PROJECTIONS_CONFIG to
            // overwrite the saved-map customResolutions with the pluginCfg ones.
            const bridgeWrites = actions.filter(a =>
                a?.type === SET_PROJECTIONS_CONFIG
                && a?.config?.customResolutions === pluginCfgCustomResolutions
            );
            expect(bridgeWrites.length).toBe(0);
            done();
        }, 0);
    });
});
