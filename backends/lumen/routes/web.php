<?php

/** @var \Laravel\Lumen\Routing\Router $router */

$router->get('/healthz', function () {
    return response()->json(['ok' => true]);
});

$router->group(['prefix' => 'auth', 'middleware' => 'auth'], function () use ($router) {
    $router->post('matrix/token', 'AuthController@matrixToken');
});

$router->group(['prefix' => 'chat', 'middleware' => 'auth'], function () use ($router) {
    $router->post('open', 'ChatController@open');
    $router->post('send', 'ChatController@sendText');
    $router->post('image/upload', 'ChatController@uploadImage');
    $router->post('report', 'ChatController@report');
    $router->post('block', 'ChatController@block');
    $router->post('admin/redact', 'ChatController@adminRedact'); // requires MODERATOR_ACCESS_TOKEN set
});
