<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $table = 'reports';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['id','room_id','message_id','reporter_id','reason','status'];
}
