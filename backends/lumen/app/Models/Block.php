<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Block extends Model
{
    protected $table = 'blocks';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['id','blocker_id','blocked_id'];
}
