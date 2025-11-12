<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserMap extends Model
{
    protected $table = 'user_maps';
    protected $primaryKey = 'platform_user_id';
    public $incrementing = false;
    protected $keyType = 'string';
    protected $fillable = ['platform_user_id','mx_user_id','mx_password_enc','display_name'];
}
