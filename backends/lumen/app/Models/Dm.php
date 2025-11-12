<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Dm extends Model
{
    protected $table = 'dms';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['id','room_id','buyer_id','seller_id','ad_id'];
}
