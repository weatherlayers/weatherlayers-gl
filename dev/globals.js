// load the library from source, set global variables used in ../index.html
import * as deckCore from '@deck.gl/core';
import * as deckExtensions from '@deck.gl/extensions';
import * as deckGeoLayers from '@deck.gl/geo-layers';
import * as deckLayers from '@deck.gl/layers';
import * as GeoTIFF from 'geotiff';
import * as WeatherLayersClient from '../src/client/index.ts';
import * as WeatherLayers from '../src/deck/index.ts';

window.deck = {...deckCore, ...deckExtensions, ...deckGeoLayers, ...deckLayers};
window.GeoTIFF = GeoTIFF;
window.WeatherLayersClient = WeatherLayersClient;
window.WeatherLayers = WeatherLayers;
