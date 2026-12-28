@extends('errors.minimal')

@section('title', $exception->getStatusCode() === 403 ? 'Akses Ditolak' : ($exception->getStatusCode() === 404 ? 'Halaman Tidak Ditemukan' : 'Permintaan Tidak Dapat Diproses'))
@section('badge', $exception->getStatusCode() === 403 ? 'Akses Terbatas' : ($exception->getStatusCode() === 404 ? 'Tidak Ditemukan' : 'Kode Error '.$exception->getStatusCode()))
@section('message', $exception->getStatusCode() === 403 ? 'Maaf, akun Anda tidak memiliki hak akses untuk membuka halaman ini.' : ($exception->getStatusCode() === 404 ? 'Halaman yang Anda cari tidak tersedia atau telah dipindahkan.' : 'Silakan kembali ke halaman sebelumnya atau muat ulang.'))
