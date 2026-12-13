// Runs the compiled library inside the XP script engine, once per engine (Nashorn and GraalJS),
// exercising every Java bean it uses: IoService, EtagService and AppHelper.
var t = require('/lib/xp/testing');
var lib = require('/lib/enonic/static');

var ioService = __.newBean('lib.enonic.libStatic.IoService');

function request(rawPath, headers) {
    return {
        contextPath: '/app',
        rawPath: '/app' + rawPath,
        path: '/app' + rawPath,
        headers: headers || {}
    };
}

function text(body) {
    return String(ioService.readText(body));
}

function serve(rawPath, headers, options) {
    var opts = options || {};
    opts.root = opts.root || 'test/static';
    return lib.requestHandler(request(rawPath, headers), opts);
}

exports.testServesFile = function () {
    var response = serve('/assets/app.js');

    t.assertEquals(200, response.status);
    t.assertEquals('console.log("app");\n', text(response.body));
    t.assertTrue(response.contentType.indexOf('javascript') >= 0, 'contentType: ' + response.contentType);
    t.assertTrue(response.headers['cache-control'].indexOf('immutable') >= 0, 'cache-control: ' + response.headers['cache-control']);
    t.assertEquals('Accept-Encoding', response.headers['vary']);
};

exports.testEtagAndNotModified = function () {
    var first = serve('/assets/app.js');
    var etag = first.headers['etag'];

    t.assertTrue(typeof etag === 'string' && etag.length > 2, 'etag: ' + etag);
    t.assertEquals(etag, serve('/assets/app.js').headers['etag']);

    var second = serve('/assets/app.js', {'If-None-Match': etag});
    t.assertEquals(304, second.status);
};

exports.testEtagDisabled = function () {
    var response = serve('/assets/app.js', {}, {etag: false});

    t.assertEquals(200, response.status);
    t.assertNull(response.headers['etag']);
};

exports.testServesBrotliVariant = function () {
    var response = serve('/assets/app.js', {'Accept-Encoding': 'gzip, deflate, br'});

    t.assertEquals(200, response.status);
    t.assertEquals('br', response.headers['content-encoding']);
    t.assertEquals('brotli-variant', text(response.body));
    t.assertTrue(/-br"$/.test(response.headers['etag']), 'etag: ' + response.headers['etag']);
};

exports.testServesGzipVariant = function () {
    var response = serve('/assets/app.js', {'Accept-Encoding': 'gzip'});

    t.assertEquals('gzip', response.headers['content-encoding']);
    t.assertEquals('gzip-variant', text(response.body));
};

exports.testNoCompressionWhenDisabled = function () {
    var response = serve('/assets/app.js', {'Accept-Encoding': 'gzip, br'}, {staticCompress: false});

    t.assertNull(response.headers['content-encoding']);
    t.assertEquals('console.log("app");\n', text(response.body));
};

exports.testIndexWithTrailingSlash = function () {
    var response = serve('/');

    t.assertEquals(200, response.status);
    t.assertTrue(text(response.body).indexOf('Hello index') >= 0);
    t.assertTrue(response.contentType.indexOf('text/html') >= 0, 'contentType: ' + response.contentType);
    t.assertTrue(response.headers['cache-control'].indexOf('immutable') < 0, 'html must not be immutable');
};

exports.testNotFound = function () {
    t.assertEquals(404, serve('/missing.js').status);
};

exports.testRejectsIllegalPath = function () {
    t.assertEquals(400, serve('/assets/../../secret.txt').status);
};

exports.testCustomContentTypeAndCacheControl = function () {
    var response = serve('/assets/app.js', {}, {
        contentType: function () {
            return 'text/x-custom';
        },
        cacheControl: function () {
            return 'no-store';
        }
    });

    t.assertEquals('text/x-custom', response.contentType);
    t.assertEquals('no-store', response.headers['cache-control']);
};

exports.testMappedRelativePath = function () {
    var relativePath = lib.mappedRelativePath('files')({contextPath: '/app', rawPath: '/app/files/assets'});

    t.assertEquals('/assets/', relativePath);
};

exports.testSpaNotFoundHandlerServesIndex = function () {
    var response = serve('/some/client/route', {}, {notFound: lib.spaNotFoundHandler});

    t.assertEquals(200, response.status);
    t.assertTrue(text(response.body).indexOf('Hello index') >= 0);
};
