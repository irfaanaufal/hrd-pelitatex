@extends('errors.minimal')

@section('title', $exception->getStatusCode() === 503 ? 'Layanan Sedang Pemeliharaan' : 'Terjadi Kesalahan Sistem')
@section('badge', $exception->getStatusCode() === 503 ? 'Pemeliharaan Sistem' : 'Gangguan Server')
@section('message', $exception->getStatusCode() === 503 ? 'Sistem HR Pelitatex sedang dalam pemeliharaan berkala dan akan segera kembali normal.' : 'Terjadi kendala internal pada server. Silakan coba lagi beberapa saat.')
